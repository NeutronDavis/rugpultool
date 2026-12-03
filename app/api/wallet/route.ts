import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import {
  getWalletWithTransactions,
  serializeWallet,
  serializeWalletTransaction,
} from "@/lib/wallet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/wallet — the signed-in user's balance and recent ledger. */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const { wallet, transactions } = await getWalletWithTransactions(
    session.user.id
  );

  return NextResponse.json({
    wallet: serializeWallet(wallet),
    transactions: transactions.map(serializeWalletTransaction),
  });
}
