import { NextResponse } from "next/server";

import { requireAdmin, setUserDisabled } from "@/lib/admin";
import {
  adminErrorResponse,
  serializeAdminUser,
} from "@/lib/admin-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** PATCH /api/admin/users/[id]/status { disabled, reason? } */
export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await requireAdmin();

    let body: { disabled?: boolean; reason?: string | null };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    if (typeof body.disabled !== "boolean") {
      return NextResponse.json(
        { error: "`disabled` must be true or false." },
        { status: 400 }
      );
    }

    const user = await setUserDisabled({
      admin,
      userId: params.id,
      disabled: body.disabled,
      reason: body.reason ?? null,
    });

    return NextResponse.json({ user: serializeAdminUser(user) });
  } catch (err) {
    return adminErrorResponse(err);
  }
}
