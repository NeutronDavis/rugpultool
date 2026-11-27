import { NextResponse } from "next/server";

import { requireAdmin, resetLicenseKey } from "@/lib/admin";
import { adminErrorResponse } from "@/lib/admin-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/admin/users/[id]/license-key { licenseKey? } */
export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await requireAdmin();

    let body: { licenseKey?: string };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const result = await resetLicenseKey({
      admin,
      userId: params.id,
      licenseKey: body.licenseKey,
    });

    return NextResponse.json(result);
  } catch (err) {
    return adminErrorResponse(err);
  }
}
