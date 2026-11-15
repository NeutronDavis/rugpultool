"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ACTION_LABEL,
  PlanBadge,
  RoleBadge,
  UserStatusBadge,
  formatExpiry,
} from "./AdminBadges";
import { UserEditorModal } from "./UserEditorModal";
import type { AdminAuditRow, AdminUserRow } from "./types";

type Props = {
  users: AdminUserRow[];
  audit: AdminAuditRow[];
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
                      <span className="font-medium">{user.email}</span>
                      <RoleBadge role={user.role} />
                    </div>
                    <div className="text-[11px] text-base-content/45">
                      {user.name ?? "No name"}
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
