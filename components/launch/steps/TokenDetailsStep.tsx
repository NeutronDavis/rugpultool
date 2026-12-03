"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";

import { Field, inputCls, selectCls, textareaCls } from "@/components/launch/LaunchFields";
import {
  LAUNCH_NETWORKS,
  type FormErrors,
  type LaunchFormState,
  type LaunchNetwork,
  type RevokeFlagKey,
  type UpdateField,
  type UpdateRevoke,
} from "@/components/launch/launch-form";

const REVOKE_TOGGLES: { key: RevokeFlagKey; label: string }[] = [
  { key: "update", label: "Revoke Update" },
  { key: "freeze", label: "Revoke Freeze" },
  { key: "mint", label: "Revoke Mint" },
  { key: "bundling", label: "Revoke Bundling" },
];

export function TokenDetailsStep({
  form,
  update,
  updateRevoke,
  errors,
}: {
  form: LaunchFormState;
  update: UpdateField;
  updateRevoke: UpdateRevoke;
  errors: FormErrors;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!form.imageFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(form.imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [form.imageFile]);

  return (
    <div className="space-y-5">
      <Field label="Launch network" error={errors.launchNetwork}>
        <select
          value={form.launchNetwork}
          onChange={(e) => update("launchNetwork", e.target.value as LaunchNetwork)}
          className={selectCls}
        >
          {LAUNCH_NETWORKS.map((network) => (
            <option key={network.value} value={network.value}>
              {network.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Name" hint="Max 32 characters" error={errors.name}>
        <input
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
          maxLength={32}
          placeholder="Enter coin name"
          className={inputCls}
        />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Ticker" hint="1–10 letters/digits" error={errors.ticker}>
          <input
            value={form.ticker}
            onChange={(e) => update("ticker", e.target.value.toUpperCase())}
            maxLength={10}
            placeholder="Enter ticker symbol"
            className={inputCls}
          />
        </Field>

        <Field label="Decimals" hint="0–9" error={errors.decimals}>
          <input
            type="number"
            min={0}
            max={9}
            step={1}
            value={form.decimals}
            onChange={(e) => update("decimals", e.target.value)}
            placeholder="9"
            className={inputCls}
          />
        </Field>
      </div>

      <Field label="Description" error={errors.description}>
        <textarea
          value={form.description}
          onChange={(e) => update("description", e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="Enter coin description"
          className={textareaCls}
        />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="Website" error={errors.website}>
          <input
            value={form.website}
            onChange={(e) => update("website", e.target.value)}
            placeholder="Enter website URL"
            className={inputCls}
          />
        </Field>
        <Field label="Twitter" error={errors.twitter}>
          <input
            value={form.twitter}
            onChange={(e) => update("twitter", e.target.value)}
            placeholder="Enter Twitter URL"
            className={inputCls}
          />
        </Field>
        <Field label="Telegram" error={errors.telegram}>
          <input
            value={form.telegram}
            onChange={(e) => update("telegram", e.target.value)}
            placeholder="Enter Telegram URL"
            className={inputCls}
          />
        </Field>
      </div>

      <Field label="Fake Marketcap (0 - 100,000)" error={errors.fakeMarketcap}>
        <input
          type="number"
          min={0}
          max={100000}
          step={1}
          value={form.fakeMarketcap}
          onChange={(e) => update("fakeMarketcap", e.target.value)}
          placeholder="Enter market cap"
          className={inputCls}
        />
      </Field>

      <Field
        label="Image"
        hint="PNG, JPG, WEBP or GIF · max 5 MB"
        error={errors.imageFile}
      >
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-32 w-full items-center justify-center gap-3 rounded-lg border border-dashed border-base-300 bg-base-100/60 p-3 text-sm text-base-content/60 transition-colors hover:border-primary/60"
        >
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="Token image preview"
              className="h-24 w-24 rounded-md object-cover"
            />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-md border border-base-300 bg-base-200">
              <ImagePlus className="h-6 w-6 text-primary" />
            </span>
          )}
          <span className="min-w-0 text-left">
            <span className="block truncate font-medium text-base-content/80">
              {form.imageFile ? form.imageFile.name : "Choose an image"}
            </span>
            <span className="mt-0.5 block text-[11px] text-base-content/40">
              {form.imageFile ? "Click to replace" : "Upload the coin artwork"}
            </span>
          </span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => update("imageFile", e.target.files?.[0] ?? null)}
        />
      </Field>

      <div>
        <span className="mb-2 block text-sm font-medium text-base-content/70">
          Revoke authorities
        </span>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {REVOKE_TOGGLES.map(({ key, label }) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-base-300 bg-base-100/60 px-3 py-2.5"
            >
              <span className="text-sm text-base-content/70">{label}</span>
              <input
                type="checkbox"
                checked={form.revoke[key]}
                onChange={(e) => updateRevoke(key, e.target.checked)}
                className="toggle toggle-primary toggle-sm"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
