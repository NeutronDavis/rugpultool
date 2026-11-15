-- Add admin role, account disable flags, and the admin audit log.
-- Apply this before deploying the new Prisma client, then run
-- `npx prisma generate` (and `npm run db:seed` to create the admin account).

ALTER TABLE `users`
  ADD COLUMN `role` ENUM('USER','ADMIN') NOT NULL DEFAULT 'USER',
  ADD COLUMN `disabled` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN `disabledAt` DATETIME(3) NULL,
  ADD COLUMN `disabledReason` VARCHAR(255) NULL;

CREATE INDEX `users_role_idx` ON `users` (`role`);
CREATE INDEX `users_disabled_idx` ON `users` (`disabled`);
CREATE INDEX `users_createdAt_idx` ON `users` (`createdAt`);

CREATE TABLE `admin_audit` (
  `id` VARCHAR(191) NOT NULL,
  `adminId` VARCHAR(191) NULL,
  `adminEmail` VARCHAR(191) NOT NULL,
  `targetUserId` VARCHAR(191) NULL,
  `targetEmail` VARCHAR(191) NOT NULL,
  `action` ENUM('PLAN_CHANGED','PASSWORD_RESET','ACCOUNT_DISABLED','ACCOUNT_ENABLED','ACCOUNT_DELETED') NOT NULL,
  `fromPlan` ENUM('FREE','TWO_MONTH','LIFETIME') NULL,
  `toPlan` ENUM('FREE','TWO_MONTH','LIFETIME') NULL,
  `fromExpiresAt` DATETIME(3) NULL,
  `toExpiresAt` DATETIME(3) NULL,
  `note` VARCHAR(255) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `admin_audit_createdAt_idx` (`createdAt`),
  INDEX `admin_audit_targetUserId_idx` (`targetUserId`),
  INDEX `admin_audit_adminId_idx` (`adminId`),
  CONSTRAINT `admin_audit_adminId_fkey` FOREIGN KEY (`adminId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `admin_audit_targetUserId_fkey` FOREIGN KEY (`targetUserId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
