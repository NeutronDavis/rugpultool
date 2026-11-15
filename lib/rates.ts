import "server-only";

/**
 * Live SOL/USD rate used by the billing engine to turn a USD package price
 * into a payable SOL amount. The landing page reads the same rate through
 * /api/rates so the number shown in the pricing cards matches the quote.
 */

const COINGECKO_SOL_URL =
  "https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd";

export class RatesUnavailableError extends Error {
  constructor(message = "Live SOL rate unavailable.") {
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

export async function getSolUsd(): Promise<number> {
  const res = await fetch(COINGECKO_SOL_URL, {
    headers: { accept: "application/json" },
    next: { revalidate: 60 },
  });

  if (!res.ok) {
    throw new RatesUnavailableError(`CoinGecko responded ${res.status}.`);
  }

  const data = (await res.json()) as { solana?: { usd?: number } };
  const sol = data.solana?.usd;

  if (!sol || !Number.isFinite(sol) || sol <= 0) {
    throw new RatesUnavailableError("CoinGecko response is missing the SOL rate.");
  }

  return sol;
}
