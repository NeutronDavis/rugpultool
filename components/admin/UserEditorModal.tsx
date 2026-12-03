"use client";

import { type FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { formatUsdCents } from "@/lib/money";
import { isLivePlan, planDurationDays } from "@/lib/plans";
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

function extendDate(expiry: string | null, days: number) {
  const now = new Date();
  const current = expiry ? new Date(expiry) : null;
  const base = current && current.getTime() > now.getTime() ? current : now;
  return new Date(base.getTime() + days * DAY_MS);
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
    username: user.username,
    plan: user.plan,
    planExpiresAt: user.planExpiresAt,
    disabled: user.disabled,
    disabledAt: user.disabledAt,
    disabledReason: user.disabledReason,
    hasLicenseKey: user.hasLicenseKey,
  });
  const [plan, setPlan] = useState<AdminPlan>(user.plan);
  const [expiryMode, setExpiryMode] = useState<"extend" | "custom">("extend");
  const [customExpiry, setCustomExpiry] = useState(() =>
    toLocalInputValue(
      user.planExpiresAt
        ? new Date(user.planExpiresAt)
        : extendDate(null, planDurationDays(user.plan === "FREE" ? "ONE_MONTH" : user.plan))
    )
  );
  const [note, setNote] = useState("");
  const [usernameInput, setUsernameInput] = useState(user.username ?? "");
  const [licenseKeyInput, setLicenseKeyInput] = useState("");
  const [generatedLicenseKey, setGeneratedLicenseKey] = useState<string | null>(
    null
  );
  const [statusReason, setStatusReason] = useState("");
  const [confirmUsername, setConfirmUsername] = useState("");
  const [walletAmount, setWalletAmount] = useState("");
  const [walletNote, setWalletNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [savingUsername, setSavingUsername] = useState(false);
  const [resettingKey, setResettingKey] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [creditingWallet, setCreditingWallet] = useState(false);

  const isSelf = user.id === adminId;
  const confirmTarget = user.username ?? user.email ?? user.id;
  const durationDays = plan === "FREE" ? 0 : planDurationDays(plan);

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
      username: detail.user.username,
      plan: detail.user.plan,
      planExpiresAt: detail.user.planExpiresAt,
      disabled: detail.user.disabled,
      disabledAt: detail.user.disabledAt,
      disabledReason: detail.user.disabledReason,
      hasLicenseKey: detail.user.hasLicenseKey,
    });
    setPlan(detail.user.plan);
    setUsernameInput(detail.user.username ?? "");
    setCustomExpiry(
      toLocalInputValue(
        detail.user.planExpiresAt
          ? new Date(detail.user.planExpiresAt)
          : extendDate(
              null,
              planDurationDays(
                detail.user.plan === "FREE" ? "ONE_MONTH" : detail.user.plan
              )
            )
      )
    );
  }, [detail]);

  const previewExpiry = useMemo(() => {
    if (plan === "FREE") return null;
    if (expiryMode === "extend") return extendDate(current.planExpiresAt, durationDays);
    if (!customExpiry) return null;
    const date = new Date(customExpiry);
    return Number.isNaN(date.getTime()) ? null : date;
  }, [plan, expiryMode, customExpiry, current.planExpiresAt, durationDays]);

  async function handlePlanSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSavingPlan(true);

    try {
      let planExpiresAt: string | null = null;
      if (plan !== "FREE") {
        const date =
          expiryMode === "extend"
            ? extendDate(current.planExpiresAt, durationDays)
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

  async function handleWalletCredit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setCreditingWallet(true);

    try {
      const res = await fetch(`/api/admin/users/${user.id}/wallet`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: walletAmount, note: walletNote }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not add wallet funds.");

      setDetail((prev) => (prev ? { ...prev, wallet: data.wallet } : prev));
      setWalletAmount("");
      setWalletNote("");
      setSuccess(
        `Wallet credited. New balance: ${formatUsdCents(data.wallet.balanceCents)}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add wallet funds.");
    } finally {
      setCreditingWallet(false);
    }
  }

  async function handleUsernameSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSavingUsername(true);

    try {
      const res = await fetch(`/api/admin/users/${user.id}/username`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: usernameInput.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not update the username.");

      setCurrent((prev) => ({ ...prev, username: data.user.username }));
      onUpdated({ id: user.id, username: data.user.username });
      setSuccess("Username updated.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update the username."
      );
    } finally {
      setSavingUsername(false);
    }
  }

  async function handleLicenseKeyReset(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setGeneratedLicenseKey(null);
    setResettingKey(true);

    try {
      const res = await fetch(`/api/admin/users/${user.id}/license-key`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          licenseKey: licenseKeyInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not reset the license key.");

      if (data.generated) {
        setGeneratedLicenseKey(data.licenseKey);
        setSuccess("License key reset. Copy the generated key now.");
      } else {
        setSuccess("License key updated.");
      }

      setLicenseKeyInput("");
      setCurrent((prev) => ({ ...prev, hasLicenseKey: true }));
      onUpdated({ id: user.id, hasLicenseKey: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not reset the license key."
      );
    } finally {
      setResettingKey(false);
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
        body: JSON.stringify({ confirmUsername }),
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
              <h2 className="truncate text-lg font-semibold">
                {current.username ?? user.email ?? "Unnamed user"}
              </h2>
              <RoleBadge role={user.role} />
              <PlanBadge plan={current.plan} />
              {current.disabled ? (
                <span className="badge badge-error badge-sm">Disabled</span>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-base-content/45">
              {user.email ?? "No email"} · Joined {user.createdAtLabel}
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
              <h3 className="text-sm font-semibold">Credentials</h3>
              <p className="text-xs text-base-content/45">
                Users sign in with their username and license key. The key is
                stored as a bcrypt hash and is only shown once when generated.
              </p>
            </div>

            <form
              onSubmit={handleUsernameSubmit}
              className="flex flex-col gap-2 sm:flex-row sm:items-end"
            >
              <label className="block flex-1">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                  Username
                </span>
                <input
                  className="input input-bordered input-sm w-full"
                  value={usernameInput}
                  onChange={(event) => setUsernameInput(event.target.value)}
                  placeholder="username"
                />
              </label>
              <button
                type="submit"
                className="btn btn-outline btn-sm"
                disabled={savingUsername}
              >
                {savingUsername ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : null}
                Save username
              </button>
            </form>

            <form
              onSubmit={handleLicenseKeyReset}
              className="flex flex-col gap-2 sm:flex-row sm:items-end"
            >
              <label className="block flex-1">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                  New license key (blank = auto-generate)
                </span>
                <input
                  type="text"
                  autoComplete="new-password"
                  className="input input-bordered input-sm w-full"
                  value={licenseKeyInput}
                  onChange={(event) => setLicenseKeyInput(event.target.value)}
                  placeholder="Leave blank to generate"
                />
              </label>
              <button
                type="submit"
                className="btn btn-outline btn-sm"
                disabled={resettingKey}
              >
                {resettingKey ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : null}
                Reset key
              </button>
            </form>

            {generatedLicenseKey ? (
              <div className="alert alert-warning items-start text-sm">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium">
                    Copy this license key now. It will not be shown again.
                  </p>
                  <code className="mt-1 block break-all rounded bg-base-100/60 px-2 py-1 font-mono text-sm">
                    {generatedLicenseKey}
                  </code>
                </div>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => {
                    void navigator.clipboard?.writeText(generatedLicenseKey);
                  }}
                >
                  Copy
                </button>
              </div>
            ) : null}

            {!current.hasLicenseKey ? (
              <p className="text-[11px] text-warning">
                This account has no license key yet. Generate one before the user
                tries to sign in.
              </p>
            ) : null}
          </section>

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
                    <option value="ONE_MONTH">1-Month (30 days)</option>
                    <option value="ONE_YEAR">1-Year (365 days)</option>
                  </select>
                </label>

                {plan !== "FREE" ? (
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
                        Extend {durationDays} days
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

              {plan !== "FREE" && expiryMode === "custom" ? (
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

              {plan !== "FREE" ? (
                <p className="text-[11px] text-base-content/45">
                  New expiry:{" "}
                  <span className="font-medium text-base-content/70">
                    {previewExpiry
                      ? formatAdminDateTime(previewExpiry.toISOString())
                      : "Pick a valid date"}
                  </span>
                </p>
              ) : (
                <p className="text-[11px] text-base-content/45">
                  Free clears the expiry and revokes paid access.
                </p>
              )}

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

          <section className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">Wallet</h3>
                <p className="text-xs text-base-content/45">
                  Platform credit in USD. Admins can add funds; users spend it on
                  liquidity provision.
                </p>
              </div>
              <Link
                href={`/wallet?user=${user.id}`}
                className="btn btn-ghost btn-xs"
              >
                Open wallet page
              </Link>
            </div>

            <div className="rounded-xl border border-base-300 bg-base-100/60 p-3.5 sm:p-4">
              <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                Current balance
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">
                {detail
                  ? formatUsdCents(detail.wallet.balanceCents)
                  : detailLoading
                    ? "Loading…"
                    : "—"}
              </p>
            </div>

            <form
              onSubmit={handleWalletCredit}
              className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end"
            >
              <label className="block">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                  Amount to add (USD)
                </span>
                <input
                  type="number"
                  min={0.01}
                  step={0.01}
                  max={1000000}
                  className="input input-bordered input-sm w-full"
                  value={walletAmount}
                  onChange={(event) => setWalletAmount(event.target.value)}
                  placeholder="50.00"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                  Note (optional)
                </span>
                <input
                  className="input input-bordered input-sm w-full"
                  maxLength={255}
                  value={walletNote}
                  onChange={(event) => setWalletNote(event.target.value)}
                  placeholder="Reason for the credit"
                />
              </label>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={creditingWallet || walletAmount.trim() === ""}
              >
                {creditingWallet ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : null}
                Add funds
              </button>
            </form>

            <p className="text-[11px] text-base-content/40">
              Credits are permanent and appear in the user&apos;s wallet history.
            </p>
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
                  {confirmTarget}
                </span>{" "}
                to confirm.
              </p>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
                <input
                  className="input input-bordered input-sm w-full flex-1"
                  value={confirmUsername}
                  onChange={(event) => setConfirmUsername(event.target.value)}
                  placeholder={confirmTarget}
                />
                <button
                  type="button"
                  className="btn btn-error btn-sm"
                  disabled={
                    isSelf ||
                    deleting ||
                    confirmUsername.trim().toLowerCase() !==
                      confirmTarget.toLowerCase()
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
