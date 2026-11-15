"use client";

import { useEffect, useState } from "react";

type Rates = {
  sol: number;
  bnb: number;
};

export function LiveCryptoQuote({ usd }: { usd: number }) {
  const [rates, setRates] = useState<Rates | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/rates", { cache: "no-store" });
        if (!res.ok) throw new Error("Rates unavailable");
        const data = (await res.json()) as Rates;
        if (!cancelled) {
          setRates(data);
          setFailed(false);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    }

    load();
    const timer = window.setInterval(load, 60_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  if (failed) {
    return (
      <p className="mt-1 text-[11px] text-base-content/35">
        Live SOL / BNB quote at application.
      </p>
    );
  }

  if (!rates) {
    return (
      <p className="mt-1 text-[11px] text-base-content/35">
        Fetching live SOL / BNB quote…
      </p>
    );
  }

  const sol = usd / rates.sol;
  const bnb = usd / rates.bnb;

  return (
    <p className="mt-1 text-[11px] text-base-content/40">
      ≈ {sol.toFixed(2)} SOL · ≈ {bnb.toFixed(2)} BNB at live rate
    </p>
  );
}
