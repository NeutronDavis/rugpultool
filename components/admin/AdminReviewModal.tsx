"use client";

import { type FormEvent, useState } from "react";

import type { AdminPlan, AdminReviewRow } from "./types";

export function AdminReviewModal({
  review,
  onClose,
  onSaved,
}: {
  review: AdminReviewRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = review !== null;
  const [authorName, setAuthorName] = useState(review?.authorName ?? "");
  const [handle, setHandle] = useState(review?.handle ?? "");
  const [plan, setPlan] = useState<AdminPlan | "">(review?.plan ?? "");
  const [rating, setRating] = useState(String(review?.rating ?? 5));
  const [title, setTitle] = useState(review?.title ?? "");
  const [body, setBody] = useState(review?.body ?? "");
  const [featured, setFeatured] = useState(review?.featured ?? false);
  const [published, setPublished] = useState(review?.published ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const payload = {
      authorName: authorName.trim(),
      handle: handle.trim() || null,
      plan: plan || null,
      rating: Number(rating),
      title: title.trim() || null,
      body: body.trim(),
      featured,
      published,
    };

    try {
      const res = await fetch(
        isEdit ? `/api/admin/reviews/${review.id}` : "/api/admin/reviews",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not save the review.");

      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the review.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-2xl p-0">
        <div className="flex items-start justify-between gap-4 border-b border-base-300 p-4 sm:p-5">
          <div>
            <h2 className="text-lg font-semibold">
              {isEdit ? "Edit review" : "New review"}
            </h2>
            <p className="mt-1 text-xs text-base-content/45">
              Drafts stay hidden from the public reviews page until published.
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

        <form onSubmit={handleSubmit} className="max-h-[70vh] space-y-4 overflow-y-auto p-4 sm:p-5">
          {error ? (
            <div role="alert" className="alert alert-error text-sm">
              <span>{error}</span>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                Author name
              </span>
              <input
                className="input input-bordered input-sm w-full"
                value={authorName}
                onChange={(event) => setAuthorName(event.target.value)}
                maxLength={80}
                required
                placeholder="Jane Trader"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                Handle (optional)
              </span>
              <input
                className="input input-bordered input-sm w-full"
                value={handle}
                onChange={(event) => setHandle(event.target.value)}
                maxLength={40}
                placeholder="@janetrader"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                Plan
              </span>
              <select
                className="select select-bordered select-sm w-full"
                value={plan}
                onChange={(event) =>
                  setPlan(event.target.value as AdminPlan | "")
                }
              >
                <option value="">No plan</option>
                <option value="FREE">Free</option>
                <option value="ONE_MONTH">1-Month</option>
                <option value="ONE_YEAR">1-Year</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
                Rating
              </span>
              <select
                className="select select-bordered select-sm w-full"
                value={rating}
                onChange={(event) => setRating(event.target.value)}
              >
                {[5, 4, 3, 2, 1].map((value) => (
                  <option key={value} value={value}>
                    {value} / 5
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
              Title (optional)
            </span>
            <input
              className="input input-bordered input-sm w-full"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              placeholder="A short headline"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
              Review body
            </span>
            <textarea
              className="textarea textarea-bordered w-full text-sm"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={6}
              maxLength={5000}
              required
              placeholder="What did the user say?"
            />
          </label>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-base-300 bg-base-100/60 px-3 py-2.5">
              <span className="text-sm text-base-content/70">Featured</span>
              <input
                type="checkbox"
                checked={featured}
                onChange={(event) => setFeatured(event.target.checked)}
                className="toggle toggle-primary toggle-sm"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-base-300 bg-base-100/60 px-3 py-2.5">
              <span className="text-sm text-base-content/70">Published</span>
              <input
                type="checkbox"
                checked={published}
                onChange={(event) => setPublished(event.target.checked)}
                className="toggle toggle-primary toggle-sm"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-base-300 pt-4">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={saving}
            >
              {saving ? (
                <span className="loading loading-spinner loading-xs" />
              ) : null}
              {isEdit ? "Save review" : "Create review"}
            </button>
          </div>
        </form>
      </div>
      <div className="modal-backdrop bg-black/60" onClick={onClose} />
    </div>
  );
}
