import { NextResponse } from "next/server";

import { requireAdmin, updateUsername } from "@/lib/admin";
import {
  adminErrorResponse,
  serializeAdminUser,
} from "@/lib/admin-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** PATCH /api/admin/users/[id]/username { username } */
export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await requireAdmin();

    let body: { username?: string };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const user = await updateUsername({
      admin,
      userId: params.id,
      username: body.username ?? "",
    });

    return NextResponse.json({ user: serializeAdminUser(user) });
  } catch (err) {
    return adminErrorResponse(err);
  }
}
