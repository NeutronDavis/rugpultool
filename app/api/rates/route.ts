import { NextResponse } from "next/server";

import { RatesUnavailableError, getRates } from "@/lib/rates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Cached USD rates for the pricing cards and checkout. The client refreshes
 * once a minute; lib/rates.ts keeps the upstream traffic well below
 * CoinGecko's limit and serves the last quote during a 429.
 */
export async function GET() {
  try {
    const rates = await getRates();
    return NextResponse.json({
      ...rates,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    if (err instanceof RatesUnavailableError) {
      console.error("[rates] failed:", err.message);
    }
    return NextResponse.json({ error: "Rates unavailable." }, { status: 503 });
  }
}
