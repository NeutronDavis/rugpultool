import { NextResponse } from "next/server";

import { requireAdmin, resetUserPassword } from "@/lib/admin";
import { adminErrorResponse } from "@/lib/admin-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/admin/users/[id]/password { password? } */
export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await requireAdmin();

    let body: { password?: string };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const result = await resetUserPassword({
      admin,
      userId: params.id,
      password: body.password,
    });

    return NextResponse.json(result);
  } catch (err) {
    return adminErrorResponse(err);
  }
}
