"use client";

import { useEffect, useState } from "react";

type Rates = {
  sol: number;
  bnb: number;
};

/**
 * Shows a USD package price as its live SOL equivalent. The rate is refreshed
 * once a minute from /api/rates, which is the same source the checkout uses.
 */
export function LiveSolPrice({ usd, className }: { usd: number; className?: string }) {
  const [solUsd, setSolUsd] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/rates", { cache: "no-store" });
        if (!res.ok) throw new Error("Rates unavailable");
        const data = (await res.json()) as Rates;
        if (!cancelled) {
          setSolUsd(data.sol);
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

  const usdLabel = `$${usd.toLocaleString("en-US")}`;

  if (failed) {
    return (
      <div className={className} aria-live="polite">
        <div className="flex items-baseline justify-center gap-1.5">
          <span className="text-4xl font-semibold tabular-nums tracking-tight">{usdLabel}</span>
        </div>
        <p className="mt-1 text-[11px] text-base-content/35">Live SOL quote unavailable</p>
      </div>
    );
  }

  if (!solUsd) {
    return (
      <div className={className} aria-live="polite">
        <div className="flex items-baseline justify-center gap-1.5">
          <span className="text-4xl font-semibold tabular-nums tracking-tight text-base-content/30">
            —
          </span>
          <span className="text-sm text-base-content/50">SOL</span>
        </div>
        <p className="mt-1 text-[11px] text-base-content/35">Fetching live quote…</p>
      </div>
    );
  }

  return (
    <div className={className} aria-live="polite">
      <div className="flex items-baseline justify-center gap-1.5">
        <span className="text-4xl font-semibold tabular-nums tracking-tight">
          ≈ {(usd / solUsd).toFixed(2)}
        </span>
        <span className="text-sm text-base-content/50">SOL</span>
      </div>
      <p className="mt-1 text-[11px] text-base-content/35">{usdLabel} at live rate</p>
    </div>
  );
}
