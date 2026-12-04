import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/admin";
import { adminErrorResponse } from "@/lib/admin-http";
import {
  createAdminReview,
  listAdminReviews,
  serializeAdminReview,
  type AdminReviewInput,
} from "@/lib/admin-reviews";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/reviews?q=&status= */
export async function GET(req: Request) {
  try {
    await requireAdmin();
    const url = new URL(req.url);
    const reviews = await listAdminReviews({
      q: url.searchParams.get("q") ?? "",
      status: url.searchParams.get("status") ?? "ALL",
    });

    return NextResponse.json({ reviews: reviews.map(serializeAdminReview) });
  } catch (err) {
    return adminErrorResponse(err);
  }
}

/** POST /api/admin/reviews */
export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();

    let body: Partial<AdminReviewInput>;
    try {
      body = (await req.json()) as Partial<AdminReviewInput>;
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const review = await createAdminReview({
      admin,
      review: body as AdminReviewInput,
    });

    return NextResponse.json(
      { review: serializeAdminReview(review) },
      { status: 201 }
    );
  } catch (err) {
    return adminErrorResponse(err);
  }
}
