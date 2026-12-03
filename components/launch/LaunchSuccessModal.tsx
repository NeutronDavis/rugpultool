"use client";

import { CheckCircle2 } from "lucide-react";

/**
 * Final-submit confirmation. The captured-form summary renders behind this
 * modal, so closing it ("View summary") reveals the details.
 */
export function LaunchSuccessModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="modal modal-open"
      role="dialog"
      aria-modal="true"
      aria-labelledby="launch-success-title"
    >
      <div className="modal-box max-w-md">
        <div role="alert" className="alert alert-success">
          <CheckCircle2 className="h-5 w-5" />
          <span id="launch-success-title" className="font-semibold">
            Coin creation successful
          </span>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-base-content/60">
          Your token configuration has been captured.
        </p>

        <button type="button" onClick={onClose} className="btn btn-primary btn-block mt-5">
          View summary
        </button>
      </div>
      <div className="modal-backdrop bg-black/60" onClick={onClose} />
    </div>
  );
}
