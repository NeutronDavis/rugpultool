"use client";

import { ArrowLeft, ArrowRight, Rocket } from "lucide-react";

export const inputCls =
  "input input-bordered w-full h-10 bg-base-100 border-base-300 px-3 text-sm text-base-content placeholder:text-base-content/40 focus:outline-none focus:border-primary";

export const textareaCls =
  "textarea textarea-bordered w-full bg-base-100 border-base-300 px-3 py-2 text-sm text-base-content placeholder:text-base-content/40 focus:outline-none focus:border-primary resize-none";

export const selectCls =
  "select select-bordered w-full h-10 min-h-0 bg-base-100 border-base-300 px-3 text-sm text-base-content focus:outline-none focus:border-primary";

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="block">
      <span className="mb-1.5 flex items-baseline justify-between gap-3 text-sm font-medium text-base-content/70">
        <span>{label}</span>
        {hint && (
          <span className="text-[11px] font-normal text-base-content/40">{hint}</span>
        )}
      </span>
      {children}
      {error && (
        <span role="alert" className="mt-1.5 block text-[11px] font-medium text-error">
          {error}
        </span>
      )}
    </div>
  );
}

export function StepNav({
  onBack,
  submitting = false,
  nextLabel = "Next",
}: {
  onBack?: () => void;
  submitting?: boolean;
  nextLabel?: string;
}) {
  return (
    <div className="flex flex-col-reverse gap-2 border-t border-base-300 pt-5 sm:flex-row sm:items-center sm:justify-between">
      {onBack ? (
        <button type="button" onClick={onBack} className="btn btn-ghost btn-sm gap-1.5 sm:btn-md">
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
      ) : (
        <span className="hidden sm:block" />
      )}

      <button type="submit" disabled={submitting} className="btn btn-primary gap-2 sm:min-w-40">
        {nextLabel}
        {nextLabel === "Create Token" ? (
          <Rocket className="h-4 w-4" />
        ) : (
          <ArrowRight className="h-4 w-4" />
        )}
      </button>
    </div>
  );
}

export function FormAlert({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="alert alert-warning alert-soft text-xs">
      <span>{children}</span>
    </div>
  );
}
