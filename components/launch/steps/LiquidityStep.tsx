"use client";

import Link from "next/link";
import { AlertTriangle, Wallet as WalletIcon } from "lucide-react";

import { Field, inputCls } from "@/components/launch/LaunchFields";
import {
  formatUsdCents,
  parseUsdToCents,
} from "@/lib/money";
import type { FormErrors, LaunchFormState, UpdateField } from "@/components/launch/launch-form";

export function LiquidityStep({
  form,
  update,
  errors,
  balanceCents,
  balanceLoading,
  balanceError,
  debitError,
}: {
  form: LaunchFormState;
  update: UpdateField;
  errors: FormErrors;
  balanceCents: number | null;
  balanceLoading: boolean;
  balanceError: string | null;
  debitError: string | null;
}) {
  const amountCents = parseUsdToCents(form.liquidityAmount);
  const shortfall =
    balanceCents !== null && amountCents !== null && amountCents > balanceCents
      ? amountCents - balanceCents
      : null;

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-base-300 bg-base-100/60 p-4">
        <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-base-content/40">
          <WalletIcon className="h-4 w-4" />
          Wallet balance
        </div>
        <div className="mt-1.5 text-2xl font-semibold tabular-nums">
          {balanceCents !== null ? (
            formatUsdCents(balanceCents)
          ) : balanceLoading ? (
            <span className="inline-flex items-center gap-2 text-base font-normal text-base-content/45">
              <span className="loading loading-spinner loading-xs" />
              Loading balance…
            </span>
          ) : (
            "—"
          )}
        </div>
        <p className="mt-1.5 text-[11px] text-base-content/40">
          Funds are added by the platform team.{" "}
          <Link href="/wallet" className="link link-primary font-medium">
            Open wallet
          </Link>
        </p>
      </div>

      {balanceError ? (
        <div role="alert" className="alert alert-warning alert-soft text-xs">
          <span>{balanceError}</span>
        </div>
      ) : null}

      <Field label="Liquidity amount (USD)" error={errors.liquidityAmount}>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-base-content/40">
            $
          </span>
          <input
            type="number"
            min={0.01}
            step={0.01}
            value={form.liquidityAmount}
            onChange={(event) => update("liquidityAmount", event.target.value)}
            placeholder="0.00"
            className={`${inputCls} pl-7`}
          />
        </div>
      </Field>

      {shortfall !== null ? (
        <div role="alert" className="alert alert-warning alert-soft items-start text-xs">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Insufficient wallet balance. You need {formatUsdCents(shortfall)} more
            before you can create this coin.
          </span>
        </div>
      ) : null}

      {debitError ? (
        <div role="alert" className="alert alert-error alert-soft text-xs">
          <span>{debitError}</span>
        </div>
      ) : null}

      <p className="text-[11px] leading-relaxed text-base-content/40">
        The amount is debited from your wallet when you click Create Token. Your
        wallet history records the payment.
      </p>
    </div>
  );
}
