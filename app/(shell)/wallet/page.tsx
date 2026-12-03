import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { ArrowLeft, Wallet as WalletIcon } from "lucide-react";

import { authOptions } from "@/lib/auth";
import { formatUsdCents } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { getWalletWithTransactions } from "@/lib/wallet";

export const metadata: Metadata = {
  title: "Wallet — rugpulltool",
  description: "Your platform wallet balance and transaction history.",
};

export const dynamic = "force-dynamic";

function formatWhen(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export default async function WalletPage({
  searchParams,
}: {
  searchParams: { user?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");

  const requestedUser = (searchParams.user ?? "").trim();
  const viewingOther = requestedUser !== "" && requestedUser !== session.user.id;

  if (viewingOther && !session.user.isAdmin) notFound();

  const targetId = viewingOther ? requestedUser : session.user.id;
  const targetUser = await prisma.user.findUnique({
    where: { id: targetId },
    select: { id: true, username: true, email: true, name: true },
  });

  if (!targetUser) notFound();

  const { wallet, transactions } = await getWalletWithTransactions(targetId);
  const displayName =
    targetUser.username ?? targetUser.email ?? targetUser.name ?? targetUser.id;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-base-content/40">
            {viewingOther ? "Admin view" : "Account"}
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight">Wallet</h1>
          <p className="mt-1 text-sm text-base-content/55">
            {viewingOther
              ? `Balance and history for ${displayName}.`
              : "Your platform balance for tooling and liquidity provision."}
          </p>
        </div>
        {viewingOther ? (
          <Link href="/admin" className="btn btn-ghost btn-sm gap-1.5">
            <ArrowLeft className="h-4 w-4" />
            Back to admin
          </Link>
        ) : null}
      </header>

      <section className="card card-border bg-base-200/50">
        <div className="card-body gap-2 p-5 sm:p-6">
          <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-base-content/40">
            <WalletIcon className="h-4 w-4" />
            Available balance
          </div>
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-semibold tabular-nums sm:text-4xl">
              {formatUsdCents(wallet.balanceCents)}
            </span>
            <span className="badge badge-ghost badge-sm">{wallet.currency}</span>
          </div>
          {viewingOther ? (
            <p className="text-xs text-base-content/45">
              Viewing {displayName}
              {targetUser.email ? ` · ${targetUser.email}` : ""}
            </p>
          ) : null}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">Transaction history</h2>
          <span className="text-[11px] text-base-content/40">
            Latest {transactions.length}
          </span>
        </div>

        {transactions.length === 0 ? (
          <p className="rounded-xl border border-base-300 bg-base-200/40 px-4 py-8 text-center text-sm text-base-content/45">
            No wallet activity yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-base-300">
            <table className="table table-sm">
              <thead>
                <tr className="border-base-300 text-[11px] uppercase tracking-[0.12em] text-base-content/40">
                  <th>Date</th>
                  <th>Type</th>
                  <th className="text-right">Amount</th>
                  <th className="text-right">Balance after</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((transaction) => {
                  const isCredit = transaction.type === "CREDIT";
                  return (
                    <tr key={transaction.id} className="border-base-300/70">
                      <td className="whitespace-nowrap text-xs text-base-content/55">
                        {formatWhen(transaction.createdAt.toISOString())}
                      </td>
                      <td>
                        <span
                          className={`badge badge-sm ${
                            isCredit
                              ? "badge-success badge-soft"
                              : "badge-warning badge-soft"
                          }`}
                        >
                          {isCredit ? "Credit" : "Debit"}
                        </span>
                      </td>
                      <td
                        className={`text-right font-mono tabular-nums ${
                          isCredit ? "text-success" : "text-base-content/70"
                        }`}
                      >
                        {isCredit ? "+" : "−"}
                        {formatUsdCents(transaction.amountCents)}
                      </td>
                      <td className="text-right font-mono tabular-nums text-base-content/70">
                        {formatUsdCents(transaction.balanceAfterCents)}
                      </td>
                      <td className="text-xs text-base-content/50">
                        {transaction.note ?? "—"}
                        {transaction.actorEmail ? (
                          <span className="block text-[10px] text-base-content/35">
                            by {transaction.actorEmail}
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-[11px] leading-relaxed text-base-content/35">
        Wallet funds are added by the platform team. Contact support if you need a
        top-up.
      </p>
    </div>
  );
}
