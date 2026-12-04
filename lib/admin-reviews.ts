import { AdminAction, Prisma, type Plan, type Review } from "@prisma/client";

import { AdminError, type AdminActor } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;
const PLAN_VALUES = new Set<Plan>(["FREE", "ONE_MONTH", "ONE_YEAR"]);

export type AdminReviewInput = {
  authorName: string;
  handle?: string | null;
  plan?: string | null;
  rating: number | string;
  title?: string | null;
  body: string;
  featured?: boolean;
  published?: boolean;
};

export type AdminReviewStatus = "ALL" | "PUBLISHED" | "DRAFT";

export type SerializedAdminReview = {
  id: string;
  authorName: string;
  handle: string | null;
  plan: Plan | null;
  rating: number;
  title: string | null;
  body: string;
  featured: boolean;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

function cleanText(
  value: unknown,
  label: string,
  max: number,
  required = false
): string | null {
  if (value == null) {
    if (required) throw new AdminError(`${label} is required.`, 400);
    return null;
  }
  if (typeof value !== "string") {
    throw new AdminError(`${label} must be text.`, 400);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    if (required) throw new AdminError(`${label} is required.`, 400);
    return null;
  }
  if (trimmed.length > max) {
    throw new AdminError(`${label} must be ${max} characters or fewer.`, 400);
  }
  return trimmed;
}

function normalizePlan(value: unknown): Plan | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string") {
    throw new AdminError("Choose a valid plan.", 400);
  }
  const upper = value.trim().toUpperCase() as Plan;
  if (!PLAN_VALUES.has(upper)) {
    throw new AdminError("Choose a valid plan.", 400);
  }
  return upper;
}

function normalizeBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") {
    throw new AdminError(`${label} must be true or false.`, 400);
  }
  return value;
}

function auditNote(value: string): string {
  return value.slice(0, 255);
}

export function normalizeAdminReviewInput(input: AdminReviewInput) {
  const authorName = cleanText(input.authorName, "Author name", 80, true);
  const handle = cleanText(input.handle, "Handle", 40);
  const title = cleanText(input.title, "Title", 120);
  const body = cleanText(input.body, "Review body", 5_000, true);
  const plan = normalizePlan(input.plan);

  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new AdminError("Rating must be a whole number from 1 to 5.", 400);
  }

  return {
    authorName: authorName as string,
    handle,
    plan,
    rating,
    title,
    body: body as string,
    featured: normalizeBoolean(input.featured ?? false, "Featured"),
    published: normalizeBoolean(input.published ?? false, "Published"),
  };
}

export function serializeAdminReview(review: Review): SerializedAdminReview {
  return {
    id: review.id,
    authorName: review.authorName,
    handle: review.handle,
    plan: review.plan,
    rating: review.rating,
    title: review.title,
    body: review.body,
    featured: review.featured,
    published: review.published,
    createdAt: review.createdAt.toISOString(),
    updatedAt: review.updatedAt.toISOString(),
  };
}

export function normalizeReviewStatus(value: unknown): AdminReviewStatus {
  const upper = typeof value === "string" ? value.trim().toUpperCase() : "ALL";
  return upper === "PUBLISHED" || upper === "DRAFT" ? upper : "ALL";
}

export async function listAdminReviews(params: {
  q?: string;
  status?: string;
}): Promise<Review[]> {
  const q = (params.q ?? "").trim();
  const status = normalizeReviewStatus(params.status);

  const where: Prisma.ReviewWhereInput = {
    ...(q
      ? {
          OR: [
            { authorName: { contains: q } },
            { handle: { contains: q } },
            { title: { contains: q } },
            { body: { contains: q } },
          ],
        }
      : {}),
    ...(status === "PUBLISHED"
      ? { published: true }
      : status === "DRAFT"
        ? { published: false }
        : {}),
  };

  return prisma.review.findMany({
    where,
    orderBy: [{ published: "asc" }, { createdAt: "desc" }],
    take: 100,
  });
}

export async function createAdminReview(input: {
  admin: AdminActor;
  review: AdminReviewInput;
}) {
  const data = normalizeAdminReviewInput(input.review);

  return prisma.$transaction(async (tx) => {
    const review = await tx.review.create({ data });

    await tx.adminAudit.create({
      data: {
        adminId: input.admin.id,
        adminEmail: input.admin.email,
        targetUserId: null,
        targetEmail: "review",
        reviewId: review.id,
        action: AdminAction.REVIEW_CREATED,
        note: auditNote(
          `Review created — ${review.title || review.authorName} (${
            review.published ? "published" : "draft"
          })`
        ),
      },
    });

    return review;
  }, TRANSACTION_OPTIONS);
}

export async function updateAdminReview(input: {
  admin: AdminActor;
  reviewId: string;
  review: AdminReviewInput;
}) {
  const data = normalizeAdminReviewInput(input.review);

  const existing = await prisma.review.findUnique({
    where: { id: input.reviewId },
  });
  if (!existing) throw new AdminError("Review not found.", 404);

  return prisma.$transaction(async (tx) => {
    const review = await tx.review.update({
      where: { id: existing.id },
      data,
    });

    await tx.adminAudit.create({
      data: {
        adminId: input.admin.id,
        adminEmail: input.admin.email,
        targetUserId: null,
        targetEmail: "review",
        reviewId: review.id,
        action: AdminAction.REVIEW_UPDATED,
        note: auditNote(
          `Review updated — ${review.title || review.authorName} (${
            review.published ? "published" : "draft"
          }${review.featured ? ", featured" : ""})`
        ),
      },
    });

    return review;
  }, TRANSACTION_OPTIONS);
}

export async function deleteAdminReview(input: {
  admin: AdminActor;
  reviewId: string;
}) {
  const existing = await prisma.review.findUnique({
    where: { id: input.reviewId },
  });
  if (!existing) throw new AdminError("Review not found.", 404);

  return prisma.$transaction(async (tx) => {
    await tx.review.delete({ where: { id: existing.id } });

    await tx.adminAudit.create({
      data: {
        adminId: input.admin.id,
        adminEmail: input.admin.email,
        targetUserId: null,
        targetEmail: "review",
        reviewId: existing.id,
        action: AdminAction.REVIEW_DELETED,
        note: auditNote(
          `Review deleted — ${existing.title || existing.authorName}`
        ),
      },
    });

    return { ok: true };
  }, TRANSACTION_OPTIONS);
}
