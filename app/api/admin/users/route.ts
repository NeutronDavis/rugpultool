import { NextResponse } from "next/server";

import { createAdminUser, requireAdmin } from "@/lib/admin";
import {
  adminErrorResponse,
  serializeAdminUser,
} from "@/lib/admin-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/admin/users { username, email?, name?, plan, planExpiresAt?, note? } */
export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();

    let body: {
      username?: string;
      email?: string | null;
      name?: string | null;
      plan?: string;
      planExpiresAt?: string | null;
      note?: string | null;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const result = await createAdminUser({
      admin,
      username: body.username ?? "",
      email: body.email ?? null,
      name: body.name ?? null,
      plan: body.plan ?? "ONE_MONTH",
      planExpiresAt: body.planExpiresAt ?? null,
      note: body.note ?? null,
    });

    return NextResponse.json(
      {
        user: serializeAdminUser(result.user),
        licenseKey: result.licenseKey,
      },
      { status: 201 }
    );
  } catch (err) {
    return adminErrorResponse(err);
  }
}
