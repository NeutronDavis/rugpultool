import type { AdminUserRow } from "./types";

const PLAN_LABEL: Record<string, string> = {
  FREE: "Free",
  ONE_MONTH: "1-Month",
  ONE_YEAR: "1-Year",
};

const PLAN_CLASS: Record<string, string> = {
  FREE: "badge-ghost",
  ONE_MONTH: "badge-warning",
  ONE_YEAR: "badge-success",
};

export function PlanBadge({ plan }: { plan: string }) {
  return (
    <span className={`badge badge-sm ${PLAN_CLASS[plan] ?? "badge-ghost"}`}>
      {PLAN_LABEL[plan] ?? plan}
    </span>
  );
}

export function RoleBadge({ role }: { role: string }) {
  if (role !== "ADMIN") return null;
  return <span className="badge badge-primary badge-sm">Admin</span>;
}

export function UserStatusBadge({ user }: { user: AdminUserRow }) {
  if (user.disabled) {
    return <span className="badge badge-error badge-sm">Disabled</span>;
  }
  if (!user.entitled) {
    return <span className="badge badge-ghost badge-sm">Not entitled</span>;
  }
  return <span className="badge badge-success badge-sm">Entitled</span>;
}

export function formatAdminDate(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}

export function formatAdminDateTime(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatExpiry(plan: string, label: string | null) {
  if (plan === "FREE" || !label) {
    return <span className="text-base-content/40">—</span>;
  }
  return <span>{label}</span>;
}

export const ACTION_LABEL: Record<string, string> = {
  PLAN_CHANGED: "Plan changed",
  PASSWORD_RESET: "Password reset (legacy)",
  LICENSE_KEY_RESET: "License key reset",
  USERNAME_CHANGED: "Username changed",
  ACCOUNT_CREATED: "Account created",
  ACCOUNT_DISABLED: "Account disabled",
  ACCOUNT_ENABLED: "Account enabled",
  ACCOUNT_DELETED: "Account deleted",
  WALLET_CREDITED: "Wallet credited",
  REVIEW_CREATED: "Review created",
  REVIEW_UPDATED: "Review updated",
  REVIEW_DELETED: "Review deleted",
};
