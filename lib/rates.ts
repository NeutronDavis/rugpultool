import "server-only";

/**
 * Live SOL/USD and BNB/USD rates used by the pricing cards and the billing
 * engine. A module-level cache keeps traffic to CoinGecko low and lets the
 * app serve the last known quote if the upstream briefly rate-limits (429).
 */

const COINGECKO_URL =
  "https://api.coingecko.com/api/v3/simple/price?ids=solana,binancecoin&vs_currencies=usd";

const TTL_MS = 60_000;
const FAILURE_BACKOFF_MS = 30_000;

export type Rates = { sol: number; bnb: number };

let cached: { rates: Rates; at: number } | null = null;
let failedAt = 0;

export class RatesUnavailableError extends Error {
  constructor(message = "Live rate unavailable.") {
    super(message);
    this.name = "RatesUnavailableError";
  }
}

export function usdToSol(usd: number, solUsd: number): number {
  if (!Number.isFinite(solUsd) || solUsd <= 0) {
    throw new RatesUnavailableError("The SOL rate must be a positive number.");
  }
  return usd / solUsd;
}

export async function getRates(): Promise<Rates> {
  if (cached && Date.now() - cached.at < TTL_MS) {
    return cached.rates;
  }

  // Don't hammer CoinGecko while it is rate-limiting us: serve the last
  // quote for a short backoff window before trying again.
  if (cached && Date.now() - failedAt < FAILURE_BACKOFF_MS) {
    return cached.rates;
  }

  try {
    const res = await fetch(COINGECKO_URL, {
      headers: { accept: "application/json" },
      next: { revalidate: 60 },
    });

    if (!res.ok) {
      throw new RatesUnavailableError(`CoinGecko responded ${res.status}.`);
    }

    const data = (await res.json()) as {
      solana?: { usd?: number };
      binancecoin?: { usd?: number };
    };
    const sol = data.solana?.usd;
    const bnb = data.binancecoin?.usd;

    if (
      !sol ||
      !bnb ||
      !Number.isFinite(sol) ||
      !Number.isFinite(bnb) ||
      sol <= 0 ||
      bnb <= 0
    ) {
      throw new RatesUnavailableError("CoinGecko response is missing a rate.");
    }

    cached = { rates: { sol, bnb }, at: Date.now() };
    failedAt = 0;
    return cached.rates;
  } catch (err) {
    failedAt = Date.now();
    // Serve the last known quote rather than failing the page on a 429.
    if (cached) return cached.rates;
    throw err instanceof RatesUnavailableError
      ? err
      : new RatesUnavailableError((err as Error).message);
  }
}

export async function getSolUsd(): Promise<number> {
  const rates = await getRates();
  return rates.sol;
}
