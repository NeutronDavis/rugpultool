"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ShieldCheck } from "lucide-react";

import { FormAlert, StepNav } from "@/components/launch/LaunchFields";
import { LaunchSuccessModal } from "@/components/launch/LaunchSuccessModal";
import { BundledWalletsStep } from "@/components/launch/steps/BundledWalletsStep";
import { LiquidityStep } from "@/components/launch/steps/LiquidityStep";
import { TokenDetailsStep } from "@/components/launch/steps/TokenDetailsStep";
import { VolumeBotStep } from "@/components/launch/steps/VolumeBotStep";
import { formatUsdCents, parseUsdToCents } from "@/lib/money";
import {
  getNetworkAmountUnit,
  initialLaunchForm,
  LAUNCH_NETWORKS,
  resizeAllocations,
  STEP_META,
  validateLiquidityStep,
  validateStep,
  type AllocationMode,
  type FormErrors,
  type LaunchFormState,
  type LaunchStep,
  type UpdateField,
  type UpdateRevoke,
} from "@/components/launch/launch-form";

export function LaunchStudio() {
  const [form, setForm] = useState<LaunchFormState>(initialLaunchForm);
  const [step, setStep] = useState<LaunchStep>(0);
  const [maxVisited, setMaxVisited] = useState<LaunchStep>(0);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [walletBalanceCents, setWalletBalanceCents] = useState<number | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [debiting, setDebiting] = useState(false);
  const [debitError, setDebitError] = useState<string | null>(null);
  const [payment, setPayment] = useState<{
    amountCents: number;
    balanceAfterCents: number;
  } | null>(null);

  const update = useCallback<UpdateField>((key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const updateRevoke = useCallback<UpdateRevoke>((key, value) => {
    setForm((prev) => ({ ...prev, revoke: { ...prev.revoke, [key]: value } }));
  }, []);

  const clearAllocationErrors = useCallback((prev: FormErrors): FormErrors => {
    const next: FormErrors = { ...prev };
    delete next.bundledAllocations;
    for (const key of Object.keys(next)) {
      if (key.startsWith("bundledAllocations.")) {
        delete next[key as keyof FormErrors];
      }
    }
    return next;
  }, []);

  const updateAllocation = useCallback(
    (index: number, value: string) => {
      setForm((prev) => {
        const allocations = [...prev.bundledAllocations];
        while (allocations.length <= index) allocations.push("");
        allocations[index] = value;
        return { ...prev, bundledAllocations: allocations };
      });
      setErrors((prev) => {
        const next = clearAllocationErrors(prev);
        delete next[`bundledAllocations.${index}`];
        return next;
      });
    },
    [clearAllocationErrors]
  );

  const setAllocations = useCallback(
    (values: string[]) => {
      setForm((prev) => ({ ...prev, bundledAllocations: values }));
      setErrors((prev) => clearAllocationErrors(prev));
    },
    [clearAllocationErrors]
  );

  const setWalletCount = useCallback((value: string) => {
    setForm((prev) => {
      const parsed = Number(value);
      const allocations =
        value.trim() !== "" && Number.isSafeInteger(parsed) && parsed >= 0
          ? resizeAllocations(prev.bundledAllocations, parsed)
          : prev.bundledAllocations;
      return { ...prev, bundledWalletCount: value, bundledAllocations: allocations };
    });
    setErrors((prev) => {
      if (!("bundledWalletCount" in prev)) return prev;
      const next = { ...prev };
      delete next.bundledWalletCount;
      return next;
    });
  }, []);

  const setAllocationMode = useCallback(
    (mode: AllocationMode) => {
      setForm((prev) => ({
        ...prev,
        bundledAllocationMode: mode,
        bundledAllocations: prev.bundledAllocations.map(() => ""),
      }));
      setErrors((prev) => clearAllocationErrors(prev));
    },
    [clearAllocationErrors]
  );

  const goToStep = useCallback(
    (next: LaunchStep) => {
      if (next > maxVisited) return;
      setErrors({});
      setStep(next);
    },
    [maxVisited]
  );

  useEffect(() => {
    if (step !== 3) return;
    let cancelled = false;

    setWalletLoading(true);
    setWalletError(null);

    fetch("/api/wallet", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not load wallet balance.");
        return data as { wallet: { balanceCents: number } };
      })
      .then((data) => {
        if (!cancelled) setWalletBalanceCents(data.wallet.balanceCents);
      })
      .catch((err) => {
        if (!cancelled) {
          setWalletError(
            err instanceof Error ? err.message : "Could not load wallet balance."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setWalletLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [step]);

  const handleSubmit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();

      if (step === 3) {
        if (walletBalanceCents === null) {
          setDebitError("Wallet balance is still loading. Try again in a moment.");
          return;
        }

        const liquidityErrors = validateLiquidityStep(form, walletBalanceCents);
        if (Object.keys(liquidityErrors).length > 0) {
          setErrors(liquidityErrors);
          return;
        }

        setErrors({});
        setDebitError(null);
        setDebiting(true);

        try {
          const res = await fetch("/api/wallet/liquidity", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ amount: form.liquidityAmount }),
          });
          const data = await res.json();

          if (!res.ok) {
            if (res.status === 402) {
              const balance =
                typeof data.balanceCents === "number" ? data.balanceCents : null;
              if (balance !== null) setWalletBalanceCents(balance);
              const requested = parseUsdToCents(form.liquidityAmount);
              setDebitError(
                requested !== null && balance !== null
                  ? `Insufficient wallet balance. You need ${formatUsdCents(
                      requested - balance
                    )} more.`
                  : "Insufficient wallet balance."
              );
              return;
            }
            throw new Error(data.error ?? "Could not complete the liquidity payment.");
          }

          setPayment({
            amountCents: data.transaction.amountCents,
            balanceAfterCents: data.wallet.balanceCents,
          });
          setWalletBalanceCents(data.wallet.balanceCents);
          setSubmitted(true);
          setShowSuccess(true);
        } catch (err) {
          setDebitError(
            err instanceof Error
              ? err.message
              : "Could not complete the liquidity payment."
          );
        } finally {
          setDebiting(false);
        }
        return;
      }

      const stepErrors = validateStep(step, form);
      if (Object.keys(stepErrors).length > 0) {
        setErrors(stepErrors);
        return;
      }

      setErrors({});

      const next = (step + 1) as LaunchStep;
      setStep(next);
      setMaxVisited((prev) => (next > prev ? next : prev));
    },
    [step, form, walletBalanceCents]
  );

  const reset = useCallback(() => {
    setForm(initialLaunchForm);
    setStep(0);
    setMaxVisited(0);
    setErrors({});
    setSubmitted(false);
    setShowSuccess(false);
    setWalletBalanceCents(null);
    setWalletLoading(false);
    setWalletError(null);
    setDebiting(false);
    setDebitError(null);
    setPayment(null);
  }, []);

  if (submitted) {
    return (
      <>
        <LaunchSummary form={form} payment={payment} onReset={reset} />
        <LaunchSuccessModal open={showSuccess} onClose={() => setShowSuccess(false)} />
      </>
    );
  }

  const meta = STEP_META[step];
  const hasErrors = Object.keys(errors).length > 0;

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="card card-border bg-base-200/50">
        <div className="card-body gap-6 p-5 sm:p-8">
          <Stepper step={step} maxVisited={maxVisited} onSelect={goToStep} />

          <header>
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-base-content/40">
              Step {step + 1} of {STEP_META.length}
            </p>
            <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-base-content sm:text-2xl">
              {meta.title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-base-content/55">
              {meta.description}
            </p>
          </header>

          {hasErrors && (
            <FormAlert>Fix the highlighted fields to continue.</FormAlert>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            {step === 0 && (
              <TokenDetailsStep
                form={form}
                update={update}
                updateRevoke={updateRevoke}
                errors={errors}
              />
            )}
            {step === 1 && (
              <BundledWalletsStep
                form={form}
                update={update}
                errors={errors}
                updateAllocation={updateAllocation}
                setAllocations={setAllocations}
                setWalletCount={setWalletCount}
                setAllocationMode={setAllocationMode}
              />
            )}
            {step === 2 && (
              <VolumeBotStep form={form} update={update} errors={errors} />
            )}
            {step === 3 && (
              <LiquidityStep
                form={form}
                update={update}
                errors={errors}
                balanceCents={walletBalanceCents}
                balanceLoading={walletLoading}
                balanceError={walletError}
                debitError={debitError}
              />
            )}

            <StepNav
              onBack={step > 0 ? () => goToStep((step - 1) as LaunchStep) : undefined}
              submitting={debiting}
              nextLabel={step === 3 ? "Create Token" : "Next"}
            />
          </form>
        </div>
      </div>
    </div>
  );
}

function Stepper({
  step,
  maxVisited,
  onSelect,
}: {
  step: LaunchStep;
  maxVisited: LaunchStep;
  onSelect: (step: LaunchStep) => void;
}) {
  return (
    <ol className="grid grid-cols-4 gap-1.5 sm:gap-2">
      {STEP_META.map((item, index) => {
        const position = index as LaunchStep;
        const isCurrent = position === step;
        const isComplete = position < maxVisited;
        const isReachable = position <= maxVisited;

        return (
          <li key={item.label}>
            <button
              type="button"
              onClick={() => onSelect(position)}
              disabled={!isReachable}
              aria-current={isCurrent ? "step" : undefined}
              className="flex w-full flex-col items-center gap-2 rounded-lg px-1 py-1.5 text-center transition-colors enabled:hover:bg-base-300/50 disabled:cursor-not-allowed"
            >
              <span
                className={`grid h-8 w-8 place-items-center rounded-full border text-xs font-semibold ${
                  isCurrent
                    ? "border-primary bg-primary text-primary-content"
                    : isComplete
                      ? "border-primary/40 bg-primary/15 text-primary"
                      : "border-base-300 bg-base-100 text-base-content/35"
                }`}
              >
                {isComplete ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : index + 1}
              </span>
              <span
                className={`text-[10px] font-medium leading-tight sm:text-[11px] ${
                  isCurrent
                    ? "text-base-content"
                    : isReachable
                      ? "text-base-content/60"
                      : "text-base-content/30"
                }`}
              >
                {item.label}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function LaunchSummary({
  form,
  payment,
  onReset,
}: {
  form: LaunchFormState;
  payment: { amountCents: number; balanceAfterCents: number } | null;
  onReset: () => void;
}) {
  const revoked = (Object.keys(form.revoke) as (keyof typeof form.revoke)[]).filter(
    (key) => form.revoke[key]
  );
  const amountUnit = getNetworkAmountUnit(form.launchNetwork);
  const networkLabel =
    LAUNCH_NETWORKS.find((network) => network.value === form.launchNetwork)?.label ??
    form.launchNetwork;

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="card card-border bg-base-200/50">
        <div className="card-body gap-5 p-5 sm:p-8">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-success/15 text-success">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-base-content sm:text-2xl">
                Form captured
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-base-content/55">
                The liquidity amount was debited from your wallet. No blockchain
                transaction has been signed and nothing was uploaded yet.
              </p>
            </div>
          </div>

          <SummarySection title="Contract creation">
            <SummaryRow label="Launch network" value={networkLabel} />
            <SummaryRow label="Name" value={form.name || "—"} />
            <SummaryRow label="Ticker" value={form.ticker ? `$${form.ticker}` : "—"} />
            <SummaryRow label="Decimals" value={form.decimals || "—"} />
            <SummaryRow label="Description" value={form.description || "—"} />
            <SummaryRow label="Website" value={form.website || "—"} />
            <SummaryRow label="Twitter" value={form.twitter || "—"} />
            <SummaryRow label="Telegram" value={form.telegram || "—"} />
            <SummaryRow
              label="Fake marketcap"
              value={form.fakeMarketcap ? Number(form.fakeMarketcap).toLocaleString() : "—"}
            />
            <SummaryRow label="Image" value={form.imageFile?.name ?? "—"} />
            <SummaryRow
              label="Revoked authorities"
              value={revoked.length > 0 ? revoked.join(", ") : "None"}
            />
          </SummarySection>

          <SummarySection title="Bundled wallets">
            <SummaryRow
              label="Allocation mode"
              value={form.bundledAllocationMode === "percent" ? "Percentage" : "Amount"}
            />
            <SummaryRow label="Dev buy" value={`${form.devBuyAmount || "0"} ${amountUnit}`} />
            <SummaryRow label="Bundled wallets" value={form.bundledWalletCount || "0"} />
            {form.bundledAllocations.map((value, index) =>
              value.trim() === "" ? null : (
                <SummaryRow
                  key={index}
                  label={`Wallet ${index + 1}`}
                  value={
                    form.bundledAllocationMode === "percent" ? `${value}%` : `${value} ${amountUnit}`
                  }
                />
              )
            )}
            <SummaryRow label="Slippage" value={form.bundledSlippage || "—"} />
            <SummaryRow
              label="Launch type"
              value={form.bundledLaunchType === "safe" ? "Safe Mode" : form.bundledLaunchType}
            />
          </SummarySection>

          <SummarySection title="Auto-Volume">
            <SummaryRow
              label="Allocated amount"
              value={`${form.allocatedAmount || "0"} ${amountUnit}`}
            />
            <SummaryRow label="Min buy" value={`${form.minBuyAmount || "0"} ${amountUnit}`} />
            <SummaryRow label="Max buy" value={`${form.maxBuyAmount || "0"} ${amountUnit}`} />
            <SummaryRow label="Slippage" value={form.volumeSlippage || "—"} />
            <SummaryRow label="Delay" value={`${form.delaySec || "0"} sec`} />
          </SummarySection>

          {payment ? (
            <SummarySection title="Payment">
              <SummaryRow
                label="Liquidity paid"
                value={formatUsdCents(payment.amountCents)}
              />
              <SummaryRow
                label="Wallet balance after"
                value={formatUsdCents(payment.balanceAfterCents)}
              />
            </SummarySection>
          ) : null}

          <button type="button" onClick={onReset} className="btn btn-primary btn-block">
            Start over
          </button>
        </div>
      </div>
    </div>
  );
}

function SummarySection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-base-300 bg-base-100/60 p-4">
      <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-base-content/40">
        {title}
      </h3>
      <dl className="mt-3 space-y-2">{children}</dl>
    </section>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <dt className="shrink-0 text-base-content/45">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-base-content/80">
        {value}
      </dd>
    </div>
  );
}
