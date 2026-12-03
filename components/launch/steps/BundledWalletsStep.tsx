"use client";

import { Field, inputCls, selectCls } from "@/components/launch/LaunchFields";
import {
  formatAllocationTotal,
  getNetworkAmountUnit,
  sumAllocations,
  type AllocationMode,
  type FormErrors,
  type LaunchFormState,
  type UpdateField,
} from "@/components/launch/launch-form";

export function BundledWalletsStep({
  form,
  update,
  errors,
  updateAllocation,
  setAllocations,
  setWalletCount,
  setAllocationMode,
}: {
  form: LaunchFormState;
  update: UpdateField;
  errors: FormErrors;
  updateAllocation: (index: number, value: string) => void;
  setAllocations: (values: string[]) => void;
  setWalletCount: (value: string) => void;
  setAllocationMode: (mode: AllocationMode) => void;
}) {
  const parsedCount = Number(form.bundledWalletCount);
  const walletCount =
    form.bundledWalletCount.trim() !== "" &&
    Number.isSafeInteger(parsedCount) &&
    parsedCount >= 0
      ? parsedCount
      : 0;

  const isPercent = form.bundledAllocationMode === "percent";
  const amountUnit = getNetworkAmountUnit(form.launchNetwork);
  const total = sumAllocations(form.bundledAllocations.slice(0, walletCount));
  const difference = 100 - total;

  const totalLabel = isPercent
    ? Math.abs(difference) <= 0.01
      ? "Total: 100%"
      : difference > 0
        ? `Total: ${formatAllocationTotal(total)}% · ${formatAllocationTotal(difference)}% left`
        : `Total: ${formatAllocationTotal(total)}% · over by ${formatAllocationTotal(-difference)}%`
    : `Total: ${formatAllocationTotal(total)} ${amountUnit}`;

  function splitEvenly() {
    if (walletCount <= 0) return;
    const base = Math.floor((100 / walletCount) * 100) / 100;
    const values = Array.from({ length: walletCount }, () => base.toString());
    const remainder = Math.round((100 - base * walletCount) * 100) / 100;
    values[walletCount - 1] = (base + remainder).toString();
    setAllocations(values);
  }

  function clearAllocations() {
    setAllocations(Array.from({ length: walletCount }, () => ""));
  }

  return (
    <div className="space-y-5">
      <Field label={`Dev Buy Amount (${amountUnit})`} error={errors.devBuyAmount}>
        <input
          type="number"
          min={0}
          step={0.01}
          value={form.devBuyAmount}
          onChange={(e) => update("devBuyAmount", e.target.value)}
          placeholder="Dev buy amount"
          className={inputCls}
        />
      </Field>

      <Field
        label="Bundled Wallets Amount"
        hint="No limit"
        error={errors.bundledWalletCount}
      >
        <input
          type="number"
          min={0}
          step={1}
          value={form.bundledWalletCount}
          onChange={(e) => setWalletCount(e.target.value)}
          placeholder="Number of wallets"
          className={inputCls}
        />
      </Field>

      {walletCount > 0 && (
        <div className="space-y-3 rounded-lg border border-base-300 bg-base-100/60 p-3 sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-base-content/70">Allocation unit</p>
              <p className="mt-0.5 text-[11px] text-base-content/40">
                Switching units clears the current allocations.
              </p>
            </div>
            <div className="join" role="group" aria-label="Allocation unit">
              <button
                type="button"
                onClick={() => setAllocationMode("percent")}
                aria-pressed={isPercent}
                className={`btn btn-sm join-item ${isPercent ? "btn-primary" : "btn-outline"}`}
              >
                %
              </button>
              <button
                type="button"
                onClick={() => setAllocationMode("amount")}
                aria-pressed={!isPercent}
                className={`btn btn-sm join-item ${isPercent ? "btn-outline" : "btn-primary"}`}
              >
                Amount
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-base-300 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-base-content/70">Wallet allocations</span>
              <span
                className={`badge badge-sm ${
                  isPercent && Math.abs(difference) > 0.01
                    ? "badge-warning badge-soft"
                    : "badge-ghost"
                }`}
              >
                {totalLabel}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {isPercent && (
                <button type="button" onClick={splitEvenly} className="btn btn-ghost btn-xs">
                  Split evenly
                </button>
              )}
              <button type="button" onClick={clearAllocations} className="btn btn-ghost btn-xs">
                Clear
              </button>
            </div>
          </div>

          {errors.bundledAllocations && (
            <p role="alert" className="text-[11px] font-medium text-error">
              {errors.bundledAllocations}
            </p>
          )}

          <div className="max-h-[26rem] space-y-2 overflow-y-auto pr-1">
            {Array.from({ length: walletCount }, (_, index) => {
              const rowError = errors[`bundledAllocations.${index}`];
              return (
                <div key={index}>
                  <div className="flex items-center gap-3">
                    <span className="w-20 shrink-0 text-xs text-base-content/50">
                      Wallet {index + 1}
                    </span>
                    <div className="relative flex-1">
                      <input
                        type="number"
                        min={0}
                        max={isPercent ? 100 : undefined}
                        step={isPercent ? 0.01 : 0.001}
                        value={form.bundledAllocations[index] ?? ""}
                        onChange={(e) => updateAllocation(index, e.target.value)}
                        aria-label={`Wallet ${index + 1} allocation ${
                          isPercent ? "percentage" : `amount in ${amountUnit}`
                        }`}
                        placeholder={isPercent ? "0" : "0.0"}
                        className={`${inputCls} ${isPercent ? "pr-8" : ""}`}
                      />
                      {isPercent && (
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-base-content/40">
                          %
                        </span>
                      )}
                    </div>
                  </div>
                  {rowError && (
                    <p role="alert" className="mt-1 pl-[5.75rem] text-[11px] font-medium text-error">
                      {rowError}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Field label="Slippage (0 - 1)" error={errors.bundledSlippage}>
        <input
          type="number"
          min={0}
          max={1}
          step={0.01}
          value={form.bundledSlippage}
          onChange={(e) => update("bundledSlippage", e.target.value)}
          placeholder="Slippage Fee"
          className={inputCls}
        />
      </Field>

      <Field label="Bundled Launch Type" error={errors.bundledLaunchType}>
        <select
          value={form.bundledLaunchType}
          onChange={(e) => update("bundledLaunchType", e.target.value as "safe")}
          className={selectCls}
        >
          <option value="safe">Safe Mode</option>
        </select>
      </Field>
    </div>
  );
}
