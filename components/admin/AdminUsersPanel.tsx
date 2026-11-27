"use client";

import { type FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";

import {
  ACTION_LABEL,
  PlanBadge,
  RoleBadge,
  UserStatusBadge,
  formatExpiry,
} from "./AdminBadges";
import { UserEditorModal } from "./UserEditorModal";
import type {
  AdminAuditRow,
  AdminPlan,
  AdminReferralRow,
  AdminUserRow,
} from "./types";

type Props = {
  users: AdminUserRow[];
  audit: AdminAuditRow[];
  referrals: AdminReferralRow[];
  adminId: string;
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  filters: { q: string; plan: string; status: string };
};

export function AdminUsersPanel({
  users,
  audit,
  referrals,
  adminId,
  page,
  pageCount,
  total,
  pageSize,
  filters,
}: Props) {
  const router = useRouter();
  const [rows, setRows] = useState(users);
  const [selected, setSelected] = useState<AdminUserRow | null>(null);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [plan, setPlan] = useState<AdminPlan>("ONE_MONTH");
  const [expiry, setExpiry] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [createdUsername, setCreatedUsername] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setRows(users);
  }, [users]);

  function handleUpdated(updated: Partial<AdminUserRow> & { id: string }) {
    setRows((prev) =>
      prev.map((row) => (row.id === updated.id ? { ...row, ...updated } : row))
    );
    setSelected((prev) =>
      prev && prev.id === updated.id ? { ...prev, ...updated } : prev
    );
    router.refresh();
  }

  function handleDeleted() {
    setSelected(null);
    router.refresh();
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setCreating(true);
    setCreateError(null);
    setCreatedKey(null);
    setCreatedUsername(null);
    setCopied(false);

    try {
      const payload: Record<string, unknown> = {
        username: username.trim().toLowerCase(),
        plan,
      };
      if (email.trim()) payload.email = email.trim();
      if (name.trim()) payload.name = name.trim();
      if (plan !== "FREE" && expiry) {
        payload.planExpiresAt = new Date(expiry).toISOString();
      }

      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not create the account.");

      setCreatedKey(data.licenseKey);
      setCreatedUsername(data.user?.username ?? null);
      setUsername("");
      setEmail("");
      setName("");
      setExpiry("");
      router.refresh();
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Could not create the account."
      );
    } finally {
      setCreating(false);
    }
  }

  function pageHref(target: number) {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.plan && filters.plan !== "ALL") {
      params.set("plan", filters.plan);
    }
    if (filters.status && filters.status !== "ALL") {
      params.set("status", filters.status);
    }
    if (target > 1) params.set("page", String(target));

    const query = params.toString();
    return query ? `/admin?${query}` : "/admin";
  }

  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <>
      <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-base-300 bg-base-200/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold">Create a new user</h2>
          <p className="text-xs text-base-content/45">
            A license key is generated automatically and shown once.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          aria-expanded={showCreate}
          onClick={() => {
            setShowCreate((open) => !open);
            setCreateError(null);
          }}
        >
          <UserPlus className="h-4 w-4" />
          {showCreate ? "Cancel" : "New user"}
        </button>
      </div>

      {showCreate ? (
        <form
          onSubmit={handleCreate}
          className="mt-3 grid gap-3 rounded-2xl border border-base-300 bg-base-200/40 p-4 sm:grid-cols-2 xl:grid-cols-6"
        >
          <label className="block">
            <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
              Username
            </span>
            <input
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="new-user"
              className="input input-bordered input-sm w-full"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
              Email (optional)
            </span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="user@example.com"
              className="input input-bordered input-sm w-full"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
              Name (optional)
            </span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Display name"
              className="input input-bordered input-sm w-full"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
              Plan
            </span>
            <select
              value={plan}
              onChange={(event) => setPlan(event.target.value as AdminPlan)}
              className="select select-bordered select-sm w-full"
            >
              <option value="ONE_MONTH">1-Month (30 days)</option>
              <option value="ONE_YEAR">1-Year (365 days)</option>
              <option value="FREE">Free (no plan)</option>
            </select>
          </label>
          {plan !== "FREE" ? (
            <label className="block">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                Term end (optional)
              </span>
              <input
                type="datetime-local"
                value={expiry}
                onChange={(event) => setExpiry(event.target.value)}
                className="input input-bordered input-sm w-full"
              />
            </label>
          ) : null}
          <div className="flex items-end">
            <button
              type="submit"
              className="btn btn-primary btn-sm w-full"
              disabled={creating || !username.trim()}
            >
              {creating ? (
                <span className="loading loading-spinner loading-xs" />
              ) : null}
              Create account
            </button>
          </div>
        </form>
      ) : null}

      {createError ? (
        <p className="mt-3 text-xs text-error">{createError}</p>
      ) : null}

      {createdKey ? (
        <div className="alert alert-warning mt-3 items-start text-sm">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium">
              {createdUsername
                ? `Account "${createdUsername}" created.`
                : "Account created."}{" "}
              Copy the license key now — it will not be shown again.
            </p>
            <code className="mt-1 block break-all rounded bg-base-100/60 px-2 py-1 font-mono text-sm">
              {createdKey}
            </code>
          </div>
          <button
            type="button"
            className="btn btn-xs"
            onClick={() => {
              if (!navigator.clipboard) return;
              void navigator.clipboard.writeText(createdKey).then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2000);
              });
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      ) : null}

      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-base-content/45">
          Showing {start}–{end} of {total}
        </p>
        <div className="join">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className="btn btn-sm join-item">
              Previous
            </Link>
          ) : (
            <span className="btn btn-sm join-item btn-disabled">Previous</span>
          )}
          <span className="btn btn-sm join-item btn-ghost no-animation">
            Page {page} / {pageCount}
          </span>
          {page < pageCount ? (
            <Link href={pageHref(page + 1)} className="btn btn-sm join-item">
              Next
            </Link>
          ) : (
            <span className="btn btn-sm join-item btn-disabled">Next</span>
          )}
        </div>
      </div>

      <div className="mt-3 overflow-x-auto rounded-2xl border border-base-300 bg-base-200/40">
        <table className="table table-sm">
          <thead>
            <tr>
              <th>User</th>
              <th>Plan</th>
              <th>Expiry</th>
              <th>Status</th>
              <th>Joined</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="py-10 text-center text-sm text-base-content/45"
                >
                  No users match these filters.
                </td>
              </tr>
            ) : (
              rows.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium">
                        {user.username ?? user.email ?? user.id}
                      </span>
                      <RoleBadge role={user.role} />
                    </div>
                    <div className="text-[11px] text-base-content/45">
                      {user.email ?? user.name ?? "No email"}
                    </div>
                  </td>
                  <td>
                    <PlanBadge plan={user.plan} />
                  </td>
                  <td className="text-xs text-base-content/60">
                    {formatExpiry(user.plan, user.planExpiresAtLabel)}
                  </td>
                  <td>
                    <UserStatusBadge user={user} />
                  </td>
                  <td className="text-xs text-base-content/50">
                    {user.createdAtLabel}
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      className="btn btn-xs btn-outline"
                      onClick={() => setSelected(user)}
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-6 rounded-2xl border border-base-300 bg-base-200/40">
        <div className="border-b border-base-300 px-4 py-3">
          <h2 className="text-sm font-semibold">Access requests</h2>
        </div>
        <div className="divide-y divide-base-300">
          {referrals.length === 0 ? (
            <p className="p-4 text-xs text-base-content/45">
              No referral requests yet.
            </p>
          ) : (
            referrals.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col gap-1 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <span className="font-medium">
                    {entry.referrer ?? "Unknown referrer"}
                  </span>
                  <span className="text-base-content/45"> · </span>
                  <span className="text-base-content/55">
                    {entry.discoverySource ?? "No discovery source"}
                  </span>
                  {entry.contactHint ? (
                    <span className="ml-2 text-base-content/40">
                      “{entry.contactHint}”
                    </span>
                  ) : null}
                </div>
                <span className="shrink-0 text-base-content/40">
                  {entry.createdAtLabel}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-base-300 bg-base-200/40">
        <div className="border-b border-base-300 px-4 py-3">
          <h2 className="text-sm font-semibold">Recent admin activity</h2>
        </div>
        <div className="divide-y divide-base-300">
          {audit.length === 0 ? (
            <p className="p-4 text-xs text-base-content/45">
              No admin actions yet.
            </p>
          ) : (
            audit.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col gap-1 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <span className="font-medium">{entry.adminEmail}</span>
                  <span className="text-base-content/45"> → </span>
                  <span className="font-medium">{entry.targetEmail}</span>
                  <span className="ml-2 badge badge-ghost badge-xs">
                    {ACTION_LABEL[entry.action] ?? entry.action}
                  </span>
                  {entry.fromPlan &&
                  entry.toPlan &&
                  entry.fromPlan !== entry.toPlan ? (
                    <span className="ml-2 text-base-content/45">
                      {entry.fromPlan} → {entry.toPlan}
                    </span>
                  ) : null}
                  {entry.note ? (
                    <span className="ml-2 text-base-content/40">
                      “{entry.note}”
                    </span>
                  ) : null}
                </div>
                <span className="shrink-0 text-base-content/40">
                  {entry.createdAtLabel}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {selected ? (
        <UserEditorModal
          user={selected}
          adminId={adminId}
          onClose={() => setSelected(null)}
          onUpdated={handleUpdated}
          onDeleted={handleDeleted}
        />
      ) : null}
    </>
  );
}
