-- Admin review management.
-- Run this BEFORE deploying the updated Prisma client, then run
-- `npx prisma generate`.

ALTER TABLE `reviews`
  ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `admin_audit`
  ADD COLUMN `reviewId` VARCHAR(191) NULL,
  ADD INDEX `admin_audit_reviewId_idx` (`reviewId`);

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
    'WALLET_CREDITED',
    'REVIEW_CREATED',
    'REVIEW_UPDATED',
    'REVIEW_DELETED'
  ) NOT NULL;
