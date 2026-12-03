import { randomBytes } from "node:crypto";

import { AdminAction, Prisma, type Plan } from "@prisma/client";
import { hash } from "bcryptjs";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { planDurationDays } from "@/lib/plans";
import { formatUsdCents, parseUsdToCents } from "@/lib/money";
import { getOrCreateWallet } from "@/lib/wallet";
import type { UserRole } from "@/types/next-auth";

export const ADMIN_PAGE_SIZE = 25;

const DAY_MS = 24 * 60 * 60 * 1000;
const USERNAME_RE = /^[a-z0-9][a-z0-9_.-]{2,63}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Aiven can take several seconds per round trip. The default interactive
// transaction budget (5s) is too tight for a write + audit insert.
const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

export class AdminError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "AdminError";
    this.status = status;
  }
}

export type AdminActor = {
  id: string;
  email: string;
};

export type AdminPlan = "FREE" | "ONE_MONTH" | "ONE_YEAR";

/** Server-side guard for every admin page and API route. */
export async function requireAdmin(): Promise<AdminActor> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new AdminError("Sign in required.", 401);
  if (!session.user.isAdmin) throw new AdminError("Admin access required.", 403);

  return {
    id: session.user.id,
    email: session.user.email ?? session.user.username ?? session.user.id,
  };
}

export async function getTargetUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AdminError("User not found.", 404);
  return user;
}

function displayUser(user: {
  username: string | null;
  email: string | null;
  id: string;
}) {
  return user.username ?? user.email ?? user.id;
}

function assertNotSelf(adminId: string, targetId: string) {
  if (adminId === targetId) {
    throw new AdminError(
      "You cannot disable or delete your own admin account.",
      409
    );
  }
}

async function assertNotLastAdmin(target: {
  role: UserRole;
  disabled: boolean;
}) {
  if (target.role !== "ADMIN" || target.disabled) return;

  const activeAdmins = await prisma.user.count({
    where: { role: "ADMIN", disabled: false },
  });
  if (activeAdmins <= 1) {
    throw new AdminError("You cannot remove the last active admin.", 409);
  }
}

export function normalizeAdminPlan(value: unknown): AdminPlan {
  if (typeof value !== "string") {
    throw new AdminError("Choose a valid plan.", 400);
  }
  const upper = value.trim().toUpperCase().replace(/[-\s]+/g, "_");
  if (upper === "FREE" || upper === "ONE_MONTH" || upper === "ONE_YEAR") {
    return upper;
  }
  throw new AdminError("Choose a valid plan.", 400);
}

export function normalizeUsername(value: unknown): string {
  if (typeof value !== "string") {
    throw new AdminError("Enter a username.", 400);
  }
  const username = value.trim().toLowerCase();
  if (!USERNAME_RE.test(username)) {
    throw new AdminError(
      "Username must be 3–64 characters: letters, numbers, dot, dash or underscore.",
      400
    );
  }
  return username;
}

function normalizeEmail(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string") {
    throw new AdminError("Enter a valid email address.", 400);
  }
  const email = value.trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 191) {
    throw new AdminError("Enter a valid email address.", 400);
  }
  return email;
}

function parseExpiry(value: unknown): Date | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string") {
    throw new AdminError("Enter a valid expiry date.", 400);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new AdminError("Enter a valid expiry date.", 400);
  }
  return date;
}

function cleanNote(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== "string") {
    throw new AdminError("Note must be text.", 400);
  }
  const note = value.trim();
  if (!note) return null;
  if (note.length > 255) {
    throw new AdminError("Note must be 255 characters or fewer.", 400);
  }
  return note;
}

function generateLicenseKey(): string {
  return `RPT-${randomBytes(15).toString("base64url")}`;
}

async function hashLicenseKey(plain: string): Promise<string> {
  if (plain.length < 8 || plain.length > 72) {
    throw new AdminError("License key must be between 8 and 72 characters.", 400);
  }
  return hash(plain, 12);
}

function isUniqueViolation(err: unknown) {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
  );
}

function expiryForPlan(plan: AdminPlan, provided: unknown): Date | null {
  if (plan === "FREE") return null;
  return (
    parseExpiry(provided) ??
    new Date(Date.now() + planDurationDays(plan) * DAY_MS)
  );
}

type AuditInput = {
  admin: AdminActor;
  targetUserId?: string | null;
  targetEmail: string;
  action: AdminAction;
  fromPlan?: Plan | null;
  toPlan?: Plan | null;
  fromExpiresAt?: Date | null;
  toExpiresAt?: Date | null;
  note?: string | null;
};

async function writeAudit(tx: Prisma.TransactionClient, input: AuditInput) {
  await tx.adminAudit.create({
    data: {
      adminId: input.admin.id,
      adminEmail: input.admin.email,
      targetUserId: input.targetUserId ?? null,
      targetEmail: input.targetEmail,
      action: input.action,
      fromPlan: input.fromPlan ?? null,
      toPlan: input.toPlan ?? null,
      fromExpiresAt: input.fromExpiresAt ?? null,
      toExpiresAt: input.toExpiresAt ?? null,
      note: input.note ?? null,
    },
  });
}

/**
 * Creates an account with a username and a generated license key. The
 * plaintext key is returned once so the admin can send it to the user.
 */
export async function createAdminUser(input: {
  admin: AdminActor;
  username: string;
  email?: string | null;
  name?: string | null;
  plan: string;
  planExpiresAt?: string | null;
  note?: string | null;
}) {
  const username = normalizeUsername(input.username);
  const email = normalizeEmail(input.email);
  const name =
    typeof input.name === "string" && input.name.trim()
      ? input.name.trim().slice(0, 80)
      : null;
  const plan = normalizeAdminPlan(input.plan);
  const planExpiresAt = expiryForPlan(plan, input.planExpiresAt);
  const note = cleanNote(input.note);
  const licenseKey = generateLicenseKey();
  const licenseKeyHash = await hashLicenseKey(licenseKey);

  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username,
          email,
          name,
          licenseKeyHash,
          plan: plan as Plan,
          planExpiresAt,
        },
        select: {
          id: true,
          username: true,
          email: true,
          name: true,
          plan: true,
          planExpiresAt: true,
          role: true,
          disabled: true,
        },
      });

      await writeAudit(tx, {
        admin: input.admin,
        targetUserId: user.id,
        targetEmail: displayUser(user),
        action: AdminAction.ACCOUNT_CREATED,
        toPlan: plan as Plan,
        toExpiresAt: planExpiresAt,
        note,
      });

      return { user, licenseKey };
    }, TRANSACTION_OPTIONS);
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AdminError("That username or email is already in use.", 409);
    }
    throw err;
  }
}

/**
 * Direct admin override of a user's plan. This intentionally bypasses
 * `applyPlanChange` so downgrades and arbitrary expiry dates are possible.
 */
export async function setUserPlan(input: {
  admin: AdminActor;
  userId: string;
  plan: string;
  planExpiresAt?: string | null;
  note?: string | null;
}) {
  const plan = normalizeAdminPlan(input.plan);
  const note = cleanNote(input.note);
  const target = await getTargetUser(input.userId);
  const planExpiresAt = expiryForPlan(plan, input.planExpiresAt);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: target.id },
      data: { plan: plan as Plan, planExpiresAt },
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        plan: true,
        planExpiresAt: true,
        role: true,
        disabled: true,
      },
    });

    await writeAudit(tx, {
      admin: input.admin,
      targetUserId: target.id,
      targetEmail: displayUser(target),
      action: AdminAction.PLAN_CHANGED,
      fromPlan: target.plan,
      toPlan: plan as Plan,
      fromExpiresAt: target.planExpiresAt,
      toExpiresAt: planExpiresAt,
      note,
    });

    return updated;
  }, TRANSACTION_OPTIONS);
}

/**
 * Admin top-up. Wallets are credit-only from the admin surface; a CREDIT
 * ledger row and an `AdminAudit` entry are written in the same transaction.
 */
export async function creditUserWallet(input: {
  admin: AdminActor;
  userId: string;
  amount: unknown;
  note?: string | null;
}) {
  const amountCents = parseUsdToCents(input.amount);
  if (amountCents === null) {
    throw new AdminError(
      "Enter a USD amount greater than zero with at most two decimal places.",
      400
    );
  }

  const note = cleanNote(input.note);
  const target = await getTargetUser(input.userId);

  return prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.upsert({
      where: { userId: target.id },
      create: { userId: target.id, balanceCents: amountCents },
      update: { balanceCents: { increment: amountCents } },
    });

    const transaction = await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: "CREDIT",
        amountCents,
        balanceAfterCents: wallet.balanceCents,
        note,
        actorEmail: input.admin.email,
      },
    });

    const auditNote = `Wallet +${formatUsdCents(amountCents)}${
      note ? ` — ${note}` : ""
    }`;

    await writeAudit(tx, {
      admin: input.admin,
      targetUserId: target.id,
      targetEmail: displayUser(target),
      action: AdminAction.WALLET_CREDITED,
      note: auditNote.slice(0, 255),
    });

    return { wallet, transaction };
  }, TRANSACTION_OPTIONS);
}

/** Generates (or accepts) a new license key and stores only its bcrypt hash. */export async function resetLicenseKey(input: {
  admin: AdminActor;
  userId: string;
  licenseKey?: string | null;
}) {
  const target = await getTargetUser(input.userId);
  const supplied =
    typeof input.licenseKey === "string" ? input.licenseKey.trim() : "";
  const generated = supplied.length === 0;
  const plain = supplied || generateLicenseKey();
  const licenseKeyHash = await hashLicenseKey(plain);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: { licenseKeyHash },
    });

    await writeAudit(tx, {
      admin: input.admin,
      targetUserId: target.id,
      targetEmail: displayUser(target),
      action: AdminAction.LICENSE_KEY_RESET,
    });
  }, TRANSACTION_OPTIONS);

  return { licenseKey: plain, generated };
}

export async function updateUsername(input: {
  admin: AdminActor;
  userId: string;
  username: string;
}) {
  const username = normalizeUsername(input.username);
  const target = await getTargetUser(input.userId);

  try {
    return await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: target.id },
        data: { username },
        select: {
          id: true,
          username: true,
          email: true,
          name: true,
          plan: true,
          planExpiresAt: true,
          role: true,
          disabled: true,
        },
      });

      await writeAudit(tx, {
        admin: input.admin,
        targetUserId: target.id,
        targetEmail: displayUser(target),
        action: AdminAction.USERNAME_CHANGED,
        note: `Username → ${username}`,
      });

      return updated;
    }, TRANSACTION_OPTIONS);
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AdminError("That username is already in use.", 409);
    }
    throw err;
  }
}

export async function setUserDisabled(input: {
  admin: AdminActor;
  userId: string;
  disabled: boolean;
  reason?: string | null;
}) {
  const target = await getTargetUser(input.userId);

  if (input.disabled) {
    assertNotSelf(input.admin.id, target.id);
    if (!target.disabled) await assertNotLastAdmin(target);
  }

  const reason = input.disabled ? cleanNote(input.reason) : null;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: target.id },
      data: {
        disabled: input.disabled,
        disabledAt: input.disabled ? new Date() : null,
        disabledReason: reason,
      },
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        plan: true,
        planExpiresAt: true,
        role: true,
        disabled: true,
        disabledAt: true,
        disabledReason: true,
      },
    });

    await writeAudit(tx, {
      admin: input.admin,
      targetUserId: target.id,
      targetEmail: displayUser(target),
      action: input.disabled
        ? AdminAction.ACCOUNT_DISABLED
        : AdminAction.ACCOUNT_ENABLED,
      fromPlan: target.plan,
      toPlan: target.plan,
      fromExpiresAt: target.planExpiresAt,
      toExpiresAt: target.planExpiresAt,
      note: reason,
    });

    return updated;
  }, TRANSACTION_OPTIONS);
}

export async function deleteUser(input: {
  admin: AdminActor;
  userId: string;
  confirmUsername: string;
}) {
  const target = await getTargetUser(input.userId);
  const expected = displayUser(target).toLowerCase();
  const confirm =
    typeof input.confirmUsername === "string"
      ? input.confirmUsername.trim().toLowerCase()
      : "";
  const alsoMatchesEmail = target.email
    ? confirm === target.email.toLowerCase()
    : false;

  if (confirm !== expected && !alsoMatchesEmail) {
    throw new AdminError(
      "Type the user's username to confirm permanent deletion.",
      400
    );
  }

  assertNotSelf(input.admin.id, target.id);
  await assertNotLastAdmin(target);

  await prisma.$transaction(async (tx) => {
    await tx.user.delete({ where: { id: target.id } });

    await writeAudit(tx, {
      admin: input.admin,
      targetUserId: null,
      targetEmail: displayUser(target),
      action: AdminAction.ACCOUNT_DELETED,
      fromPlan: target.plan,
      fromExpiresAt: target.planExpiresAt,
    });
  }, TRANSACTION_OPTIONS);

  return { ok: true };
}

/** User detail + recent payments for the edit modal. */
export async function getUserDetail(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      email: true,
      name: true,
      image: true,
      plan: true,
      planExpiresAt: true,
      role: true,
      disabled: true,
      disabledAt: true,
      disabledReason: true,
      createdAt: true,
      passwordHash: true,
      licenseKeyHash: true,
    },
  });

  if (!user) throw new AdminError("User not found.", 404);

  const [payments, wallet] = await Promise.all([
    prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    getOrCreateWallet(userId),
  ]);

  return { user, wallet, payments };
}
