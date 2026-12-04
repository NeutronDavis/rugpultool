import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { ArrowLeft, CalendarClock, Eye, Star, StarOff } from "lucide-react";

import { AdminReviewsPanel } from "@/components/admin/AdminReviewsPanel";
import type { AdminReviewRow } from "@/components/admin/types";
import { authOptions } from "@/lib/auth";
import {
  listAdminReviews,
  serializeAdminReview,
  type AdminReviewStatus,
} from "@/lib/admin-reviews";

export const metadata: Metadata = {
  title: "Reviews — Admin — rugpulltool",
  description: "Create, edit, publish, feature, and delete user reviews.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type SearchParams = {
  q?: string;
  status?: string;
};

function normalizeStatus(value: string | undefined): AdminReviewStatus {
  const upper = (value ?? "ALL").toUpperCase();
  return upper === "PUBLISHED" || upper === "DRAFT" ? upper : "ALL";
}

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.isAdmin) notFound();

  const q = (searchParams.q ?? "").trim();
  const status = normalizeStatus(searchParams.status);

  let all: AdminReviewRow[] = [];
  let rows: AdminReviewRow[] = [];
  let loadFailed = false;

  try {
    const [allReviews, filtered] = await Promise.all([
      listAdminReviews({}),
      listAdminReviews({ q, status }),
    ]);
    all = allReviews.map(serializeAdminReview);
    rows = filtered.map(serializeAdminReview);
  } catch (err) {
    console.error("[admin/reviews] load failed:", (err as Error).message);
    loadFailed = true;
  }

  const published = all.filter((review) => review.published).length;
  const drafts = all.length - published;
  const featured = all.filter((review) => review.featured).length;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-base-content/40">
            Admin
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight">Reviews</h1>
          <p className="mt-1 max-w-2xl text-sm text-base-content/55">
            Create, edit, publish, feature, and delete reviews. Only published
            reviews appear on the public reviews page.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/reviews" target="_blank" className="btn btn-ghost btn-sm gap-1.5">
            <Eye className="h-4 w-4" />
            Public page
          </Link>
          <Link href="/admin" className="btn btn-outline btn-sm gap-1.5">
            <ArrowLeft className="h-4 w-4" />
            Back to users
          </Link>
        </div>
      </header>

      {loadFailed ? (
        <div role="alert" className="alert alert-warning alert-soft text-sm">
          <span>Reviews are temporarily unavailable. Database request failed.</span>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { label: "Total", value: all.length, icon: <CalendarClock className="h-4 w-4" /> },
          { label: "Published", value: published, icon: <Eye className="h-4 w-4" /> },
          { label: "Drafts", value: drafts, icon: <StarOff className="h-4 w-4" /> },
          { label: "Featured", value: featured, icon: <Star className="h-4 w-4" /> },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-base-300 bg-base-200/40 p-3.5"
          >
            <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
              {stat.icon}
              {stat.label}
            </div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums">
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      <form
        method="get"
        action="/admin/reviews"
        className="flex flex-col gap-3 rounded-2xl border border-base-300 bg-base-200/40 p-3 sm:flex-row sm:items-end"
      >
        <label className="block flex-1">
          <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
            Search
          </span>
          <input
            name="q"
            defaultValue={q}
            placeholder="Author, handle, title or body"
            className="input input-bordered input-sm w-full"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.14em] text-base-content/40">
            Status
          </span>
          <select
            name="status"
            defaultValue={status}
            className="select select-bordered select-sm"
          >
            <option value="ALL">All</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
          </select>
        </label>

        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary btn-sm">
            Filter
          </button>
          <Link href="/admin/reviews" className="btn btn-ghost btn-sm">
            Reset
          </Link>
        </div>
      </form>

      <AdminReviewsPanel reviews={rows} />
    </div>
  );
}
