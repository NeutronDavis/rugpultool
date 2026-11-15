import { randomBytes } from "node:crypto";

import { AdminAction, type Plan, type Prisma } from "@prisma/client";
import { hash } from "bcryptjs";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TWO_MONTH_DURATION_DAYS } from "@/lib/plans";
import type { UserRole } from "@/types/next-auth";

export const ADMIN_PAGE_SIZE = 25;

const DAY_MS = 24 * 60 * 60 * 1000;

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

export type AdminPlan = "FREE" | "TWO_MONTH" | "LIFETIME";

/** Server-side guard for every admin page and API route. */
export async function requireAdmin(): Promise<AdminActor> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new AdminError("Sign in required.", 401);
  if (!session.user.isAdmin) throw new AdminError("Admin access required.", 403);

  return { id: session.user.id, email: session.user.email ?? "" };
}

export async function getTargetUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AdminError("User not found.", 404);
  return user;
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
  const upper = value.trim().toUpperCase();
  if (upper === "FREE" || upper === "TWO_MONTH" || upper === "LIFETIME") {
    return upper;
  }
  throw new AdminError("Choose a valid plan.", 400);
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

  let planExpiresAt: Date | null = null;
  if (plan === "TWO_MONTH") {
    planExpiresAt =
      parseExpiry(input.planExpiresAt) ??
      new Date(Date.now() + TWO_MONTH_DURATION_DAYS * DAY_MS);
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: target.id },
      data: { plan: plan as Plan, planExpiresAt },
      select: {
        id: true,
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
      targetEmail: target.email,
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

export async function resetUserPassword(input: {
  admin: AdminActor;
  userId: string;
  password?: string | null;
}) {
  const target = await getTargetUser(input.userId);
  const supplied =
    typeof input.password === "string" ? input.password.trim() : "";
  const generated = supplied.length === 0;
  const plain = supplied || randomBytes(12).toString("base64url");

  if (plain.length < 8 || plain.length > 72) {
    throw new AdminError("Password must be between 8 and 72 characters.", 400);
  }

  const passwordHash = await hash(plain, 12);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: { passwordHash },
    });

    await writeAudit(tx, {
      admin: input.admin,
      targetUserId: target.id,
      targetEmail: target.email,
      action: AdminAction.PASSWORD_RESET,
    });
  }, TRANSACTION_OPTIONS);

  return { password: plain, generated };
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
      targetEmail: target.email,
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
  confirmEmail: string;
}) {
  const target = await getTargetUser(input.userId);
  const confirm =
    typeof input.confirmEmail === "string"
      ? input.confirmEmail.trim().toLowerCase()
      : "";

  if (confirm !== target.email.toLowerCase()) {
    throw new AdminError(
      "Type the user's email to confirm permanent deletion.",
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
      targetEmail: target.email,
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
    },
  });

  if (!user) throw new AdminError("User not found.", 404);

  const payments = await prisma.payment.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return { user, payments };
}
