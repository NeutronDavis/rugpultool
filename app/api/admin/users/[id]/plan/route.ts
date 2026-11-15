import { NextResponse } from "next/server";

import { requireAdmin, setUserPlan } from "@/lib/admin";
import {
  adminErrorResponse,
  serializeAdminUser,
} from "@/lib/admin-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** PATCH /api/admin/users/[id]/plan { plan, planExpiresAt?, note? } */
export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await requireAdmin();

    let body: {
      plan?: string;
      planExpiresAt?: string | null;
      note?: string | null;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const user = await setUserPlan({
      admin,
      userId: params.id,
      plan: body.plan ?? "",
      planExpiresAt: body.planExpiresAt ?? null,
      note: body.note ?? null,
    });

    return NextResponse.json({ user: serializeAdminUser(user) });
  } catch (err) {
    return adminErrorResponse(err);
  }
}
