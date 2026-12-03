import { NextResponse } from "next/server";

import { creditUserWallet, requireAdmin } from "@/lib/admin";
import { adminErrorResponse } from "@/lib/admin-http";
import { serializeWallet, serializeWalletTransaction } from "@/lib/wallet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/admin/users/[id]/wallet { amount, note? } — admin credit. */
export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await requireAdmin();

    let body: { amount?: unknown; note?: string | null };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const result = await creditUserWallet({
      admin,
      userId: params.id,
      amount: body.amount,
      note: body.note ?? null,
    });

    return NextResponse.json({
      wallet: serializeWallet(result.wallet),
      transaction: serializeWalletTransaction(result.transaction),
    });
  } catch (err) {
    return adminErrorResponse(err);
  }
}
