"use client";

import { Field, inputCls } from "@/components/launch/LaunchFields";
import {
  getNetworkAmountUnit,
  type FormErrors,
  type LaunchFormState,
  type UpdateField,
} from "@/components/launch/launch-form";

export function VolumeBotStep({
  form,
  update,
  errors,
}: {
  form: LaunchFormState;
  update: UpdateField;
  errors: FormErrors;
}) {
  const amountUnit = getNetworkAmountUnit(form.launchNetwork);

  return (
    <div className="space-y-5">
      <Field label={`Allocated Amount (${amountUnit})`} error={errors.allocatedAmount}>
        <input
          type="number"
          min={0}
          step={0.01}
          value={form.allocatedAmount}
          onChange={(e) => update("allocatedAmount", e.target.value)}
          placeholder="Allocated amount"
          className={inputCls}
        />
      </Field>

      <Field label={`Min Buy Amount (${amountUnit})`} error={errors.minBuyAmount}>
        <input
          type="number"
          min={0}
          step={0.01}
          value={form.minBuyAmount}
          onChange={(e) => update("minBuyAmount", e.target.value)}
          placeholder="Volume Min Buy"
          className={inputCls}
        />
      </Field>

      <Field label={`Max Buy Amount (${amountUnit})`} error={errors.maxBuyAmount}>
        <input
          type="number"
          min={0}
          step={0.01}
          value={form.maxBuyAmount}
          onChange={(e) => update("maxBuyAmount", e.target.value)}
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
