import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { parseUsdToCents } from "@/lib/money";
import {
  debitWallet,
  InsufficientFundsError,
  serializeWallet,
  serializeWalletTransaction,
} from "@/lib/wallet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/wallet/liquidity { amount }
 *
 * Debits the signed-in user's wallet for a liquidity payment. The balance check
 * and decrement happen server-side so a stale client cannot overdraw.
 */
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let body: { amount?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const amountCents = parseUsdToCents(body.amount);
  if (amountCents === null) {
    return NextResponse.json(
      { error: "Enter a USD amount greater than zero with at most two decimals." },
      { status: 400 }
    );
  }

  try {
    const result = await debitWallet({
      userId: session.user.id,
      amountCents,
      note: "Liquidity provision",
    });

    return NextResponse.json({
      wallet: serializeWallet(result.wallet),
      transaction: serializeWalletTransaction(result.transaction),
    });
  } catch (err) {
    if (err instanceof InsufficientFundsError) {
      return NextResponse.json(
        {
          error: "Insufficient wallet balance.",
          balanceCents: err.balanceCents,
          balanceUsd: err.balanceCents / 100,
        },
        { status: 402 }
      );
    }

    console.error("[wallet] liquidity debit failed:", err);
    return NextResponse.json(
      { error: "Could not debit the wallet." },
      { status: 500 }
    );
  }
}
