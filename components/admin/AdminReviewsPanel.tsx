"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Star, Trash2 } from "lucide-react";

import { formatAdminDate } from "./AdminBadges";
import { AdminReviewModal } from "./AdminReviewModal";
import type { AdminPlan, AdminReviewRow } from "./types";

const PLAN_LABEL: Record<AdminPlan, string> = {
  FREE: "Free",
  ONE_MONTH: "1-Month",
  ONE_YEAR: "1-Year",
};

export function AdminReviewsPanel({ reviews }: { reviews: AdminReviewRow[] }) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<AdminReviewRow | null>(null);
  const [deleting, setDeleting] = useState<AdminReviewRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/reviews/${deleting.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not delete the review.");
      setDeleting(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the review.");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-base-content/45">
          {reviews.length} {reviews.length === 1 ? "review" : "reviews"} shown
        </p>
        <button
          type="button"
          className="btn btn-primary btn-sm gap-1.5"
          onClick={() => setCreating(true)}
        >
          <Plus className="h-4 w-4" />
          New review
        </button>
      </div>

      {error ? (
        <div role="alert" className="alert alert-error text-sm">
          <span>{error}</span>
        </div>
      ) : null}

      {reviews.length === 0 ? (
        <p className="rounded-xl border border-base-300 bg-base-200/40 px-4 py-10 text-center text-sm text-base-content/45">
          No reviews yet. Create the first one.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-base-300">
          <table className="table table-sm">
            <thead>
              <tr className="border-base-300 text-[11px] uppercase tracking-[0.12em] text-base-content/40">
                <th>Author</th>
                <th>Rating</th>
                <th>Review</th>
                <th>Plan</th>
                <th>Status</th>
                <th>Created</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {reviews.map((review) => (
                <tr key={review.id} className="border-base-300/70 align-top">
                  <td>
                    <div className="font-medium">{review.authorName}</div>
                    {review.handle ? (
                      <div className="text-[11px] text-base-content/40">
                        {review.handle}
                      </div>
                    ) : null}
                  </td>
                  <td>
                    <span className="inline-flex items-center gap-1 text-xs tabular-nums">
                      <Star className="h-3.5 w-3.5 fill-warning text-warning" />
                      {review.rating}/5
                    </span>
                  </td>
                  <td className="max-w-[280px]">
                    {review.title ? (
                      <div className="font-medium">{review.title}</div>
                    ) : null}
                    <p className="line-clamp-2 text-xs text-base-content/50">
                      {review.body}
                    </p>
                  </td>
                  <td className="text-xs text-base-content/55">
                    {review.plan ? PLAN_LABEL[review.plan] : "—"}
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      <span
                        className={`badge badge-sm ${
                          review.published ? "badge-success" : "badge-ghost"
                        }`}
                      >
                        {review.published ? "Published" : "Draft"}
                      </span>
                      {review.featured ? (
                        <span className="badge badge-warning badge-sm">Featured</span>
                      ) : null}
                    </div>
                  </td>
                  <td className="whitespace-nowrap text-xs text-base-content/50">
                    {formatAdminDate(review.createdAt)}
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs gap-1"
                        onClick={() => setEditing(review)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs gap-1 text-error"
                        onClick={() => setDeleting(review)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {creating ? (
        <AdminReviewModal
          review={null}
          onClose={() => setCreating(false)}
          onSaved={() => router.refresh()}
        />
      ) : null}

      {editing ? (
        <AdminReviewModal
          review={editing}
          onClose={() => setEditing(null)}
          onSaved={() => router.refresh()}
        />
      ) : null}

      {deleting ? (
        <div className="modal modal-open">
          <div className="modal-box max-w-md">
            <h2 className="text-lg font-semibold">Delete review</h2>
            <p className="mt-2 text-sm text-base-content/60">
              Permanently delete the review by{" "}
              <span className="font-medium text-base-content/80">
                {deleting.authorName}
              </span>
              ? This cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setDeleting(null)}
                disabled={deleteBusy}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-error btn-sm"
                onClick={handleDelete}
                disabled={deleteBusy}
              >
                {deleteBusy ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : null}
                Delete review
              </button>
            </div>
          </div>
          <div
            className="modal-backdrop bg-black/60"
            onClick={() => (deleteBusy ? null : setDeleting(null))}
          />
        </div>
      ) : null}
    </div>
  );
}
