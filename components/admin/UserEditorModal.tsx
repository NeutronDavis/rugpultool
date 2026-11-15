"use client";

import { type FormEvent, useEffect, useMemo, useState } from "react";

import { isLivePlan, TWO_MONTH_DURATION_DAYS } from "@/lib/plans";
import {
  PlanBadge,
  RoleBadge,
  formatAdminDate,
  formatAdminDateTime,
} from "./AdminBadges";
import type {
  AdminPlan,
  AdminUserDetail,
  AdminUserRow,
} from "./types";

const DAY_MS = 86_400_000;

function extendDate(expiry: string | null) {
  const now = new Date();
  const current = expiry ? new Date(expiry) : null;
  const base = current && current.getTime() > now.getTime() ? current : now;
  return new Date(base.getTime() + TWO_MONTH_DURATION_DAYS * DAY_MS);
}

function toLocalInputValue(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

type Props = {
  user: AdminUserRow;
  adminId: string;
  onClose: () => void;
  onUpdated: (user: Partial<AdminUserRow> & { id: string }) => void;
  onDeleted: () => void;
};

export function UserEditorModal({
  user,
  adminId,
  onClose,
  onUpdated,
  onDeleted,
}: Props) {
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(true);
  const [current, setCurrent] = useState({
    plan: user.plan,
    planExpiresAt: user.planExpiresAt,
    disabled: user.disabled,
    disabledAt: user.disabledAt,
    disabledReason: user.disabledReason,
    hasPassword: user.hasPassword,
  });
  const [plan, setPlan] = useState<AdminPlan>(user.plan);
  const [expiryMode, setExpiryMode] = useState<"extend" | "custom">("extend");
  const [customExpiry, setCustomExpiry] = useState(() =>
    toLocalInputValue(
      user.planExpiresAt ? new Date(user.planExpiresAt) : extendDate(null)
    )
  );
  const [note, setNote] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(
    null
  );
  const [statusReason, setStatusReason] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isSelf = user.id === adminId;

  useEffect(() => {
    let cancelled = false;
    setDetailLoading(true);

    fetch(`/api/admin/users/${user.id}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not load user details.");
        if (!cancelled) setDetail(data as AdminUserDetail);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Could not load user details."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user.id]);

  useEffect(() => {
    if (!detail) return;
    setCurrent({
      plan: detail.user.plan,
      planExpiresAt: detail.user.planExpiresAt,
      disabled: detail.user.disabled,
      disabledAt: detail.user.disabledAt,
      disabledReason: detail.user.disabledReason,
      hasPassword: detail.user.hasPassword,
    });
    setPlan(detail.user.plan);
    setCustomExpiry(
      toLocalInputValue(
        detail.user.planExpiresAt
          ? new Date(detail.user.planExpiresAt)
          : extendDate(null)
      )
    );
  }, [detail]);

  const previewExpiry = useMemo(() => {
    if (plan !== "TWO_MONTH") return null;
    if (expiryMode === "extend") return extendDate(current.planExpiresAt);
    if (!customExpiry) return null;
    const date = new Date(customExpiry);
    return Number.isNaN(date.getTime()) ? null : date;
  }, [plan, expiryMode, customExpiry, current.planExpiresAt]);

  async function handlePlanSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSavingPlan(true);

    try {
      let planExpiresAt: string | null = null;
      if (plan === "TWO_MONTH") {
        const date =
          expiryMode === "extend"
            ? extendDate(current.planExpiresAt)
            : new Date(customExpiry);
        if (Number.isNaN(date.getTime())) {
          throw new Error("Choose a valid expiry date.");
        }
        planExpiresAt = date.toISOString();
      }

      const res = await fetch(`/api/admin/users/${user.id}/plan`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, planExpiresAt, note }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not update the plan.");

      setCurrent((prev) => ({
        ...prev,
        plan: data.user.plan,
        planExpiresAt: data.user.planExpiresAt,
      }));
      onUpdated({
        ...data.user,
        planExpiresAtLabel: data.user.planExpiresAt
          ? formatAdminDate(data.user.planExpiresAt)
          : null,
        entitled:
          !data.user.disabled &&
          isLivePlan(data.user.plan, data.user.planExpiresAt),
      });
      setSuccess("Subscription updated.");
      setNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the plan.");
    } finally {
      setSavingPlan(false);
    }
  }

  async function handlePasswordReset(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setGeneratedPassword(null);
    setResettingPassword(true);

    try {
      const res = await fetch(`/api/admin/users/${user.id}/password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: passwordInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not reset the password.");

      if (data.generated) {
        setGeneratedPassword(data.password);
        setSuccess("Password reset. Copy the generated password now.");
      } else {
        setSuccess("Password updated.");
      }

      setPasswordInput("");
      setCurrent((prev) => ({ ...prev, hasPassword: true }));
      onUpdated({ id: user.id, hasPassword: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not reset the password."
      );
    } finally {
      setResettingPassword(false);
    }
  }

  async function handleToggleStatus() {
    setError(null);
    setSuccess(null);
    setTogglingStatus(true);

    try {
      const nextDisabled = !current.disabled;
      const res = await fetch(`/api/admin/users/${user.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          disabled: nextDisabled,
          reason: statusReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not update the account.");

      setCurrent((prev) => ({
        ...prev,
        disabled: data.user.disabled,
        disabledAt: data.user.disabledAt,
        disabledReason: data.user.disabledReason,
      }));
      onUpdated({
        ...data.user,
        entitled:
          !data.user.disabled &&
          isLivePlan(data.user.plan, data.user.planExpiresAt),
      });
      setStatusReason("");
      setSuccess(
        data.user.disabled
          ? "Account disabled. Access is revoked on the next session read."
          : "Account enabled."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update the account."
      );
    } finally {
      setTogglingStatus(false);
    }
  }

  async function handleDelete() {
    setError(null);
    setSuccess(null);
    setDeleting(true);

    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not delete the user.");

      onDeleted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the user.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-3xl p-0">
        <div className="flex items-start justify-between gap-4 border-b border-base-300 p-4 sm:p-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-semibold">{user.email}</h2>
              <RoleBadge role={user.role} />
              {current.disabled ? (
                <span className="badge badge-error badge-sm">Disabled</span>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-base-content/45">
              {user.name ?? "No name"} · Joined {user.createdAtLabel}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-circle"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="max-h-[72vh] space-y-6 overflow-y-auto p-4 sm:p-5">
          {error ? (
            <div role="alert" className="alert alert-error text-sm">
              <span>{error}</span>
            </div>
          ) : null}
          {success ? (
            <div role="alert" className="alert alert-success text-sm">
              <span>{success}</span>
            </div>
          ) : null}

          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold">Subscription</h3>
              <p className="text-xs text-base-content/45">
                Admin overrides apply on the user&apos;s next session read.
              </p>
            </div>

            <form onSubmit={handlePlanSubmit} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                    Plan
                  </span>
                  <select
                    className="select select-bordered select-sm w-full"
                    value={plan}
                    onChange={(event) =>
                      setPlan(event.target.value as AdminPlan)
                    }
                  >
                    <option value="FREE">Free</option>
                    <option value="TWO_MONTH">2-Month</option>
                    <option value="LIFETIME">Lifetime</option>
                  </select>
                </label>

                {plan === "TWO_MONTH" ? (
                  <div>
                    <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                      Expiry mode
                    </span>
                    <div className="join w-full">
                      <button
                        type="button"
                        className={`btn btn-sm join-item flex-1 ${
                          expiryMode === "extend"
                            ? "btn-primary"
                            : "btn-outline"
                        }`}
                        onClick={() => setExpiryMode("extend")}
                      >
                        Extend 60 days
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm join-item flex-1 ${
                          expiryMode === "custom"
                            ? "btn-primary"
                            : "btn-outline"
                        }`}
                        onClick={() => setExpiryMode("custom")}
                      >
                        Custom
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>

              {plan === "TWO_MONTH" && expiryMode === "custom" ? (
                <label className="block">
                  <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                    Custom expiry (local time)
                  </span>
                  <input
                    type="datetime-local"
                    className="input input-bordered input-sm w-full"
                    value={customExpiry}
                    onChange={(event) => setCustomExpiry(event.target.value)}
                  />
                </label>
              ) : null}

              {plan === "TWO_MONTH" ? (
                <p className="text-[11px] text-base-content/45">
                  New expiry:{" "}
                  <span className="font-medium text-base-content/70">
                    {previewExpiry
                      ? formatAdminDateTime(previewExpiry.toISOString())
                      : "Pick a valid date"}
                  </span>
                </p>
              ) : null}
              {plan === "LIFETIME" ? (
                <p className="text-[11px] text-base-content/45">
                  Lifetime access never expires.
                </p>
              ) : null}
              {plan === "FREE" ? (
                <p className="text-[11px] text-base-content/45">
                  Free clears the expiry and revokes paid access.
                </p>
              ) : null}

              <label className="block">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                  Note (optional)
                </span>
                <input
                  className="input input-bordered input-sm w-full"
                  maxLength={255}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Reason for the change"
                />
              </label>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={savingPlan}
                >
                  {savingPlan ? (
                    <span className="loading loading-spinner loading-xs" />
                  ) : null}
                  Save subscription
                </button>
              </div>
            </form>
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Payment history</h3>
              {detailLoading ? (
                <span className="loading loading-spinner loading-xs" />
              ) : null}
            </div>

            {detail && detail.payments.length === 0 ? (
              <p className="text-xs text-base-content/45">
                No payments recorded.
              </p>
            ) : null}

            {detail && detail.payments.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-base-300">
                <table className="table table-xs">
                  <thead>
                    <tr>
                      <th>Plan</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Date</th>
                      <th>Signature</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.payments.map((payment) => (
                      <tr key={payment.id}>
                        <td>
                          <PlanBadge plan={payment.plan} />
                        </td>
                        <td className="font-mono tabular-nums">
                          {payment.amountSol.toFixed(4)} SOL
                        </td>
                        <td>
                          <span
                            className={`badge badge-xs ${
                              payment.status === "CONFIRMED"
                                ? "badge-success"
                                : payment.status === "PENDING"
                                  ? "badge-warning"
                                  : "badge-error"
                            }`}
                          >
                            {payment.status}
                          </span>
                        </td>
                        <td className="text-xs text-base-content/50">
                          {formatAdminDate(payment.createdAt)}
                        </td>
                        <td>
                          {payment.signature ? (
                            <a
                              className="link link-hover font-mono text-[10px]"
                              href={`https://solscan.io/tx/${payment.signature}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {payment.signature.slice(0, 6)}…
                              {payment.signature.slice(-4)}
                            </a>
                          ) : (
                            <span className="text-base-content/35">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>

          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold">Password</h3>
              <p className="text-xs text-base-content/45">
                {current.hasPassword
                  ? "Reset the credentials password. The current password stops working immediately."
                  : "This account has no password (Google sign-in). Setting one also enables email sign-in."}
              </p>
            </div>

            <form
              onSubmit={handlePasswordReset}
              className="flex flex-col gap-2 sm:flex-row sm:items-end"
            >
              <label className="block flex-1">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                  New password (blank = auto-generate)
                </span>
                <input
                  type="text"
                  autoComplete="new-password"
                  className="input input-bordered input-sm w-full"
                  value={passwordInput}
                  onChange={(event) => setPasswordInput(event.target.value)}
                  placeholder="Leave blank to generate"
                />
              </label>
              <button
                type="submit"
                className="btn btn-outline btn-sm"
                disabled={resettingPassword}
              >
                {resettingPassword ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : null}
                Reset password
              </button>
            </form>

            {generatedPassword ? (
              <div className="alert alert-warning items-start text-sm">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium">
                    Copy this password now. It will not be shown again.
                  </p>
                  <code className="mt-1 block break-all rounded bg-base-100/60 px-2 py-1 font-mono text-sm">
                    {generatedPassword}
                  </code>
                </div>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => {
                    void navigator.clipboard?.writeText(generatedPassword);
                  }}
                >
                  Copy
                </button>
              </div>
            ) : null}
          </section>

          <section className="space-y-3 rounded-xl border border-error/30 bg-error/5 p-3.5 sm:p-4">
            <div>
              <h3 className="text-sm font-semibold text-error">Danger zone</h3>
              <p className="text-xs text-base-content/45">
                Disabling blocks sign-in and paid access. Deletion is permanent.
              </p>
            </div>

            {isSelf ? (
              <p className="text-xs text-warning">
                You cannot disable or delete your own account.
              </p>
            ) : null}

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <label className="block flex-1">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                  Reason (optional)
                </span>
                <input
                  className="input input-bordered input-sm w-full"
                  maxLength={255}
                  value={statusReason}
                  onChange={(event) => setStatusReason(event.target.value)}
                  placeholder={
                    current.disabled
                      ? "Reason for re-enabling"
                      : "Why is this account being disabled?"
                  }
                />
              </label>
              <button
                type="button"
                className={`btn btn-sm ${
                  current.disabled ? "btn-success" : "btn-warning"
                }`}
                disabled={isSelf || togglingStatus}
                onClick={handleToggleStatus}
              >
                {togglingStatus ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : null}
                {current.disabled ? "Enable account" : "Disable account"}
              </button>
            </div>

            <div className="border-t border-error/20 pt-3">
              <p className="text-xs text-base-content/50">
                Permanently delete this user and cascade their payments. Type{" "}
                <span className="font-mono text-base-content/80">
                  {user.email}
                </span>{" "}
                to confirm.
              </p>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
                <input
                  className="input input-bordered input-sm w-full flex-1"
                  value={confirmEmail}
                  onChange={(event) => setConfirmEmail(event.target.value)}
                  placeholder={user.email}
                />
                <button
                  type="button"
                  className="btn btn-error btn-sm"
                  disabled={
                    isSelf ||
                    deleting ||
                    confirmEmail.trim().toLowerCase() !==
                      user.email.toLowerCase()
                  }
                  onClick={handleDelete}
                >
                  {deleting ? (
                    <span className="loading loading-spinner loading-xs" />
                  ) : null}
                  Delete permanently
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      <div className="modal-backdrop bg-black/60" onClick={onClose} />
    </div>
  );
}
