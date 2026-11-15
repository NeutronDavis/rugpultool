import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import type { Prisma } from "@prisma/client";
import {
  AlertTriangle,
  BadgeCheck,
  CalendarClock,
  CreditCard,
  Infinity as InfinityIcon,
  UserX,
  Users,
} from "lucide-react";

import { AdminUsersPanel } from "@/components/admin/AdminUsersPanel";
import {
  formatAdminDate,
  formatAdminDateTime,
} from "@/components/admin/AdminBadges";
import type { AdminAuditRow, AdminUserRow } from "@/components/admin/types";
import { StatCard } from "@/components/StatCard";
import { authOptions } from "@/lib/auth";
import { isLivePlan } from "@/lib/plans";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Admin — rugpulltool",
  description: "Manage users, plans, and account access.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

type SearchParams = {
  q?: string;
  plan?: string;
  status?: string;
  page?: string;
};

function normalizePlanFilter(value: string | undefined) {
  const upper = (value ?? "ALL").toUpperCase();
  return ["ALL", "FREE", "TWO_MONTH", "LIFETIME", "EXPIRED"].includes(upper)
    ? upper
    : "ALL";
}

function normalizeStatusFilter(value: string | undefined) {
  const upper = (value ?? "ALL").toUpperCase();
  return ["ALL", "ACTIVE", "DISABLED"].includes(upper) ? upper : "ALL";
}

async function withDbRetry<T>(fn: () => Promise<T>, attempts = 2): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (attempts <= 1) throw err;
    await new Promise((resolve) => setTimeout(resolve, 400));
    return withDbRetry(fn, attempts - 1);
  }
}

type CountRow = {
  total: bigint;
  entitled: bigint;
  lifetime: bigint;
  twoMonth: bigint;
  expired: bigint;
  disabled: bigint;
  payments: bigint;
};

async function getCounts() {
  const [row] = await prisma.$queryRaw<CountRow[]>`
    SELECT
      COUNT(*) AS total,
      COUNT(CASE WHEN disabled = 0 AND (plan = 'LIFETIME' OR (plan = 'TWO_MONTH' AND planExpiresAt > UTC_TIMESTAMP(3))) THEN 1 END) AS entitled,
      COUNT(CASE WHEN plan = 'LIFETIME' THEN 1 END) AS lifetime,
      COUNT(CASE WHEN plan = 'TWO_MONTH' AND planExpiresAt > UTC_TIMESTAMP(3) THEN 1 END) AS twoMonth,
      COUNT(CASE WHEN plan = 'TWO_MONTH' AND planExpiresAt <= UTC_TIMESTAMP(3) THEN 1 END) AS expired,
      COUNT(CASE WHEN disabled = 1 THEN 1 END) AS disabled,
      (SELECT COUNT(*) FROM payments WHERE status = 'CONFIRMED') AS payments
    FROM users
  `;

  return {
    total: Number(row?.total ?? 0),
    entitled: Number(row?.entitled ?? 0),
    lifetime: Number(row?.lifetime ?? 0),
    twoMonth: Number(row?.twoMonth ?? 0),
    expired: Number(row?.expired ?? 0),
    disabled: Number(row?.disabled ?? 0),
    payments: Number(row?.payments ?? 0),
  };
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) notFound();

  const q = (searchParams.q ?? "").trim();
  const planFilter = normalizePlanFilter(searchParams.plan);
  const statusFilter = normalizeStatusFilter(searchParams.status);
  const requestedPage = Math.max(1, Number(searchParams.page) || 1);

  const where: Prisma.UserWhereInput = {
    ...(q
      ? {
          OR: [
            { email: { contains: q } },
            { name: { contains: q } },
          ],
        }
      : {}),
    ...(planFilter === "EXPIRED"
      ? { plan: "TWO_MONTH", planExpiresAt: { lte: new Date() } }
      : planFilter !== "ALL"
        ? { plan: planFilter as "FREE" | "TWO_MONTH" | "LIFETIME" }
        : {}),
    ...(statusFilter === "DISABLED"
      ? { disabled: true }
      : statusFilter === "ACTIVE"
        ? { disabled: false }
        : {}),
  };

  const total = await withDbRetry(() => prisma.user.count({ where }));
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);

  const [users, counts, audit] = await Promise.all([
    withDbRetry(() =>
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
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
          createdAt: true,
          passwordHash: true,
        },
      })
    ),
    withDbRetry(() => getCounts()),
    withDbRetry(() =>
      prisma.adminAudit.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
      })
    ),
  ]);

  const userRows: AdminUserRow[] = users.map((user) => ({
    id: user.id,
    email: user.email,
    name: user.name,
    plan: user.plan,
    planExpiresAt: user.planExpiresAt?.toISOString() ?? null,
    planExpiresAtLabel: user.planExpiresAt
      ? formatAdminDate(user.planExpiresAt.toISOString())
      : null,
    role: user.role,
    disabled: user.disabled,
    disabledAt: user.disabledAt?.toISOString() ?? null,
    disabledReason: user.disabledReason,
    createdAt: user.createdAt.toISOString(),
    createdAtLabel: formatAdminDate(user.createdAt.toISOString()),
    hasPassword: Boolean(user.passwordHash),
    entitled: !user.disabled && isLivePlan(user.plan, user.planExpiresAt),
  }));

  const auditRows: AdminAuditRow[] = audit.map((entry) => ({
    id: entry.id,
    adminEmail: entry.adminEmail,
    targetEmail: entry.targetEmail,
    action: entry.action,
    fromPlan: entry.fromPlan,
    toPlan: entry.toPlan,
    fromExpiresAt: entry.fromExpiresAt?.toISOString() ?? null,
    toExpiresAt: entry.toExpiresAt?.toISOString() ?? null,
    note: entry.note,
    createdAt: entry.createdAt.toISOString(),
    createdAtLabel: formatAdminDateTime(entry.createdAt.toISOString()),
  }));

  return (
    <div className="py-4 sm:py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-base-content/40">
            Admin
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Users &amp; subscriptions
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-base-content/55">
            Search accounts, override plans, reset passwords, and suspend
            access. Every change is logged.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-base-content/45">
          <span className="badge badge-outline border-base-300">
            {total} matching
          </span>
          <span className="badge badge-outline border-base-300">
            {counts.payments} confirmed payments
          </span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard
          title="Users"
          value={counts.total}
          subtitle="All accounts"
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          title="Entitled"
          value={counts.entitled}
          subtitle="Active paid access"
          icon={<BadgeCheck className="h-4 w-4" />}
          variant="success"
        />
        <StatCard
          title="Lifetime"
          value={counts.lifetime}
          subtitle="Never expires"
          icon={<InfinityIcon className="h-4 w-4" />}
        />
        <StatCard
          title="2-Month"
          value={counts.twoMonth}
          subtitle="Active terms"
          icon={<CalendarClock className="h-4 w-4" />}
          variant="warn"
        />
        <StatCard
          title="Expired"
          value={counts.expired}
          subtitle="2-Month lapsed"
          icon={<AlertTriangle className="h-4 w-4" />}
          variant="danger"
        />
        <StatCard
          title="Disabled"
          value={counts.disabled}
          subtitle="Sign-in blocked"
          icon={<UserX className="h-4 w-4" />}
          variant="danger"
        />
      </div>

      <form
        method="get"
        action="/admin"
        className="mt-5 flex flex-col gap-3 rounded-2xl border border-base-300 bg-base-200/40 p-3 sm:flex-row sm:items-end"
      >
        <label className="block flex-1">
          <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
            Search
          </span>
          <input
            name="q"
            defaultValue={q}
            placeholder="Email or name"
            className="input input-bordered input-sm w-full"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
            Plan
          </span>
          <select
            name="plan"
            defaultValue={planFilter}
            className="select select-bordered select-sm"
          >
            <option value="ALL">All plans</option>
            <option value="FREE">Free</option>
            <option value="TWO_MONTH">2-Month</option>
            <option value="LIFETIME">Lifetime</option>
            <option value="EXPIRED">Expired</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
            Status
          </span>
          <select
            name="status"
            defaultValue={statusFilter}
            className="select select-bordered select-sm"
          >
            <option value="ALL">All</option>
            <option value="ACTIVE">Active</option>
            <option value="DISABLED">Disabled</option>
          </select>
        </label>

        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary btn-sm">
            Filter
          </button>
          <Link href="/admin" className="btn btn-ghost btn-sm">
            Reset
          </Link>
        </div>
      </form>

      <AdminUsersPanel
        users={userRows}
        audit={auditRows}
        adminId={session.user.id}
        page={page}
        pageCount={pageCount}
        total={total}
        pageSize={PAGE_SIZE}
        filters={{ q, plan: planFilter, status: statusFilter }}
      />

      <p className="mt-6 flex items-center gap-1.5 text-[11px] text-base-content/35">
        <CreditCard className="h-3.5 w-3.5" />
        Plan overrides are manual grants and do not create payment records.
      </p>
    </div>
  );
}
