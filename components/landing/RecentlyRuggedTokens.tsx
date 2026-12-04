"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";

import { CoinLogo } from "@/components/CoinLogo";
import { formatUsd, timeAgo } from "@/lib/utils";
import type { RugToken, ScanResponse } from "@/types/token";

const LIMIT = 8;

export function RecentlyRuggedTokens() {
  const [tokens, setTokens] = useState<RugToken[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/rugs", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`status ${res.status}`);
        return (await res.json()) as ScanResponse;
      })
      .then((data) => {
        if (cancelled) return;
        setTokens(
          (data.tokens ?? [])
            .filter((token) => token.classification === "RUGGED")
            .slice(0, LIMIT)
        );
      })
      .catch(() => {
        if (!cancelled) setTokens([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section id="rugs" className="border-y border-base-300 bg-base-200/30">
      <div className="mx-auto max-w-7xl px-3 py-12 sm:px-6 sm:py-16 lg:px-8">
        <h2 className="text-3xl font-semibold tracking-tight text-balance-tight sm:text-4xl">
          Recently Rugpulled Tokens
        </h2>

        <div className="mt-6 overflow-hidden rounded-2xl border border-base-300 bg-base-100/60">
          {loading ? (
            <div className="flex items-center justify-center gap-2 px-4 py-10 text-base text-base-content/45">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading recent tokens…
            </div>
          ) : tokens.length === 0 ? (
            <p className="px-4 py-10 text-center text-base text-base-content/45">
              No rugged tokens detected in the latest scan.
            </p>
          ) : (
            <ul className="divide-y divide-base-300">
              {tokens.map((token) => {
                const externalUrl =
                  token.pairUrl || `https://solscan.io/token/${token.mint}`;
                return (
                  <li key={token.mint}>
                    <a
                      href={externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 px-3 py-3 transition-colors hover:bg-base-200/60 sm:px-4"
                    >
                      <CoinLogo
                        src={token.icon}
                        symbol={token.symbol}
                        name={token.name}
                        size="sm"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="truncate text-base font-medium">{token.name}</span>
                          <span className="font-mono text-xs text-base-content/40">
                            ${token.symbol}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-xs text-base-content/40">
                          {token.pairCreatedAt ? `${timeAgo(token.pairCreatedAt)} · ` : ""}
                          {formatUsd(token.liquidityUsd)} liquidity
                        </span>
                      </span>
                      <span className="badge badge-error badge-soft badge-sm shrink-0">
                        Rugged
                      </span>
                      <ExternalLink
                        className="h-3.5 w-3.5 shrink-0 text-base-content/30"
                        aria-hidden
                      />
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
