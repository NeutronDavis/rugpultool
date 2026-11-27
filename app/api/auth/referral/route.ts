import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_LEN = 191;

function clean(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, MAX_LEN);
}

/**
 * POST /api/auth/referral
 * Captures an access request from the public sign-up tab. Accounts are still
 * provisioned manually in /admin after the requestor messages Telegram.
 */
export async function POST(req: Request) {
  let body: { referrer?: string; discoverySource?: string; contactHint?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const referrer = clean(body.referrer);
  const discoverySource = clean(body.discoverySource);
  const contactHint = clean(body.contactHint);

  if (!referrer && !discoverySource && !contactHint) {
    return NextResponse.json(
      { error: "Tell us who referred you or where you found Rugpulltool." },
      { status: 400 }
    );
  }

  try {
    const request = await prisma.referralRequest.create({
      data: { referrer, discoverySource, contactHint },
      select: { id: true, createdAt: true },
    });

    return NextResponse.json({ request }, { status: 201 });
  } catch (err) {
    console.error("[referral] database error:", (err as Error).message);
    return NextResponse.json(
      { error: "Could not record the request. Please try again." },
      { status: 503 }
    );
  }
}
