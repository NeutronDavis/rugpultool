import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Rates = {
  sol: number;
  bnb: number;
  updatedAt: string;
};

/**
 * Cached USD rates for the launch-desk pricing cards. The client refreshes
 * once a minute; the server cache keeps CoinGecko traffic low.
 */
export async function GET() {
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=solana,binancecoin&vs_currencies=usd",
      {
        headers: { accept: "application/json" },
        next: { revalidate: 60 },
      }
    );

    if (!res.ok) throw new Error(`CoinGecko responded ${res.status}`);

    const data = (await res.json()) as {
      solana?: { usd?: number };
      binancecoin?: { usd?: number };
    };

    const sol = data.solana?.usd;
    const bnb = data.binancecoin?.usd;
    if (!sol || !bnb) throw new Error("CoinGecko response is missing a rate");

    const payload: Rates = {
      sol,
      bnb,
      updatedAt: new Date().toISOString(),
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("[rates] failed:", (err as Error).message);
    return NextResponse.json({ error: "Rates unavailable." }, { status: 503 });
  }
}
