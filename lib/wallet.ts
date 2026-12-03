import type { Wallet, WalletTransaction } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { centsToUsd } from "@/lib/money";

export { formatUsdCents, parseUsdToCents, MAX_ADJUSTMENT_CENTS } from "@/lib/money";

const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

export class InsufficientFundsError extends Error {
  balanceCents: number;

  constructor(balanceCents: number) {
    super("Insufficient wallet balance.");
    this.name = "InsufficientFundsError";
    this.balanceCents = balanceCents;
  }
}

export type SerializedWallet = {
  id: string;
  balanceCents: number;
  balanceUsd: number;
  currency: string;
};

export type SerializedWalletTransaction = {
  id: string;
  type: WalletTransaction["type"];
  amountCents: number;
  amountUsd: number;
  balanceAfterCents: number;
  balanceAfterUsd: number;
  note: string | null;
  actorEmail: string | null;
  createdAt: string;
};

export function serializeWallet(wallet: Wallet): SerializedWallet {
  return {
    id: wallet.id,
    balanceCents: wallet.balanceCents,
    balanceUsd: centsToUsd(wallet.balanceCents),
    currency: wallet.currency,
  };
}

export function serializeWalletTransaction(
  transaction: WalletTransaction
): SerializedWalletTransaction {
  return {
    id: transaction.id,
    type: transaction.type,
    amountCents: transaction.amountCents,
    amountUsd: centsToUsd(transaction.amountCents),
    balanceAfterCents: transaction.balanceAfterCents,
    balanceAfterUsd: centsToUsd(transaction.balanceAfterCents),
    note: transaction.note,
    actorEmail: transaction.actorEmail,
    createdAt: transaction.createdAt.toISOString(),
  };
}

/** Lazily create a wallet so every user has one on first access. */
export async function getOrCreateWallet(userId: string): Promise<Wallet> {
  return prisma.wallet.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
}

export async function getWalletWithTransactions(userId: string, take = 50) {
  const wallet = await getOrCreateWallet(userId);
  const transactions = await prisma.walletTransaction.findMany({
    where: { walletId: wallet.id },
    orderBy: { createdAt: "desc" },
    take,
  });
  return { wallet, transactions };
}

/**
 * Conditional decrement so concurrent requests cannot overdraw the wallet.
 */
export async function debitWallet(input: {
  userId: string;
  amountCents: number;
  note?: string | null;
}) {
  const { userId, amountCents } = input;
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    throw new Error("Debit amount must be a positive integer number of cents.");
  }

  const note = input.note?.trim().slice(0, 255) || null;

  return prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });

    const updated = await tx.wallet.updateMany({
      where: { id: wallet.id, balanceCents: { gte: amountCents } },
      data: { balanceCents: { decrement: amountCents } },
    });

    if (updated.count === 0) {
      const current = await tx.wallet.findUnique({ where: { id: wallet.id } });
      throw new InsufficientFundsError(current?.balanceCents ?? 0);
    }

    const after = await tx.wallet.findUniqueOrThrow({ where: { id: wallet.id } });
    const transaction = await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: "DEBIT",
        amountCents,
        balanceAfterCents: after.balanceCents,
        note,
      },
    });

    return { wallet: after, transaction };
  }, TRANSACTION_OPTIONS);
}
