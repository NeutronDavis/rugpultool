import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/admin";
import { adminErrorResponse } from "@/lib/admin-http";
import {
  deleteAdminReview,
  serializeAdminReview,
  updateAdminReview,
  type AdminReviewInput,
} from "@/lib/admin-reviews";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** PATCH /api/admin/reviews/[id] */
export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await requireAdmin();

    let body: Partial<AdminReviewInput>;
    try {
      body = (await req.json()) as Partial<AdminReviewInput>;
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const review = await updateAdminReview({
      admin,
      reviewId: params.id,
      review: body as AdminReviewInput,
    });

    return NextResponse.json({ review: serializeAdminReview(review) });
  } catch (err) {
    return adminErrorResponse(err);
  }
}

/** DELETE /api/admin/reviews/[id] */
export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await requireAdmin();
    const result = await deleteAdminReview({ admin, reviewId: params.id });
    return NextResponse.json(result);
  } catch (err) {
    return adminErrorResponse(err);
  }
}
