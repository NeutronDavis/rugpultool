"use client";

import { Field, inputCls } from "@/components/launch/LaunchFields";
import type { FormErrors, LaunchFormState, UpdateField } from "@/components/launch/launch-form";

export function VolumeBotStep({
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
      <Field label="Allocated Amount (SOL)" error={errors.allocatedAmountSol}>
        <input
          type="number"
          min={0}
          step={0.01}
          value={form.allocatedAmountSol}
          onChange={(e) => update("allocatedAmountSol", e.target.value)}
          placeholder="Allocated amount"
          className={inputCls}
        />
      </Field>

      <Field label="Min Buy Amount (SOL)" error={errors.minBuySol}>
        <input
          type="number"
          min={0}
          step={0.01}
          value={form.minBuySol}
          onChange={(e) => update("minBuySol", e.target.value)}
          placeholder="Volume Min Buy"
          className={inputCls}
        />
      </Field>

      <Field label="Max Buy Amount (SOL)" error={errors.maxBuySol}>
        <input
          type="number"
          min={0}
          step={0.01}
          value={form.maxBuySol}
          onChange={(e) => update("maxBuySol", e.target.value)}
          placeholder="Volume Max Buy"
          className={inputCls}
        />
      </Field>

      <Field label="Slippage (0 - 1)" error={errors.volumeSlippage}>
        <input
          type="number"
          min={0}
          max={1}
          step={0.01}
          value={form.volumeSlippage}
          onChange={(e) => update("volumeSlippage", e.target.value)}
          placeholder="Slippage Fee"
          className={inputCls}
        />
      </Field>

      <Field label="Delay (in sec)" error={errors.delaySec}>
        <input
          type="number"
          min={0}
          step={1}
          value={form.delaySec}
          onChange={(e) => update("delaySec", e.target.value)}
          placeholder="Delay between buys"
          className={inputCls}
        />
      </Field>
    </div>
  );
}
