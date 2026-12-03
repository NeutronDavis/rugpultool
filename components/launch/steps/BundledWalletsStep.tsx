"use client";

import { Field, inputCls, selectCls } from "@/components/launch/LaunchFields";
import type { FormErrors, LaunchFormState, UpdateField } from "@/components/launch/launch-form";

export function BundledWalletsStep({
  form,
  update,
  errors,
}: {
  form: LaunchFormState;
  update: UpdateField;
  errors: FormErrors;
}) {
  return (
    <div className="space-y-5">
      <Field label="Dev Buy Amount (SOL)" error={errors.devBuySol}>
        <input
          type="number"
          min={0}
          step={0.01}
          value={form.devBuySol}
          onChange={(e) => update("devBuySol", e.target.value)}
          placeholder="Dev buy amount"
          className={inputCls}
        />
      </Field>

      <Field label="Bundled Buy Amount (SOL)" error={errors.bundledBuySol}>
        <input
          type="number"
          min={0}
          step={0.01}
          value={form.bundledBuySol}
          onChange={(e) => update("bundledBuySol", e.target.value)}
          placeholder="Bundled Buy Amount"
          className={inputCls}
        />
      </Field>

      <Field
        label="Bundled Wallets Amount (max 24)"
        hint="0–24"
        error={errors.bundledWalletCount}
      >
        <input
          type="number"
          min={0}
          max={24}
          step={1}
          value={form.bundledWalletCount}
          onChange={(e) => update("bundledWalletCount", e.target.value)}
          placeholder="Bundled Wallets"
          className={inputCls}
        />
      </Field>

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
