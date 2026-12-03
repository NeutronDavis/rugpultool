-- Per-user USD wallet + append-only ledger.
-- Run this BEFORE deploying the updated Prisma client, then run
-- `npx prisma generate`.
--
-- Aiven enforces sql_require_primary_key, so both tables declare a primary key
-- explicitly. Wallet balances and ledger amounts are stored in integer cents.

CREATE TABLE IF NOT EXISTS `wallets` (
  `id`           VARCHAR(191) NOT NULL,
  `userId`       VARCHAR(191) NOT NULL,
  `balanceCents` INT          NOT NULL DEFAULT 0,
  `currency`     VARCHAR(3)   NOT NULL DEFAULT 'USD',
  `createdAt`    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt`    DATETIME(3)  NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `wallets_userId_key` (`userId`),
  CONSTRAINT `wallets_userId_fkey`
    FOREIGN KEY (`userId`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `wallet_transactions` (
  `id`                VARCHAR(191) NOT NULL,
  `walletId`          VARCHAR(191) NOT NULL,
  `type`              ENUM('CREDIT','DEBIT') NOT NULL,
  `amountCents`       INT          NOT NULL,
  `balanceAfterCents` INT          NOT NULL,
  `note`              VARCHAR(255) NULL,
  `actorEmail`        VARCHAR(191) NULL,
  `createdAt`         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `wallet_transactions_walletId_createdAt_idx` (`walletId`, `createdAt`),
  CONSTRAINT `wallet_transactions_walletId_fkey`
    FOREIGN KEY (`walletId`) REFERENCES `wallets` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Extend the admin audit action enum with wallet credits.
ALTER TABLE `admin_audit`
  MODIFY `action` ENUM(
    'PLAN_CHANGED',
    'PASSWORD_RESET',
    'LICENSE_KEY_RESET',
    'USERNAME_CHANGED',
    'ACCOUNT_CREATED',
    'ACCOUNT_DISABLED',
    'ACCOUNT_ENABLED',
    'ACCOUNT_DELETED',
    'WALLET_CREDITED'
  ) NOT NULL;
