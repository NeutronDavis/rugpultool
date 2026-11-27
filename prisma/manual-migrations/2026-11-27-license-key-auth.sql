-- Platform simplification + license-key auth.
-- Run BEFORE `prisma db push`/deploying the new Prisma client on an existing DB.
--
-- 1. Collapse Plan to FREE / ONE_MONTH / ONE_YEAR.
-- 2. Make users.email optional and add username + licenseKeyHash.
-- 3. Add referral_requests.
-- 4. Extend AdminAction with the license-key / username / account-created events.

-- ---------------------------------------------------------------------------
-- 0. Snapshot enough state to roll back the enum remap if needed.
--    Aiven enforces sql_require_primary_key, so the snapshots are created with
--    an explicit primary key instead of `CREATE TABLE ... AS SELECT`.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS _users_plan_backup_20261127 (
  id            VARCHAR(191) NOT NULL,
  plan          VARCHAR(16)  NULL,
  planExpiresAt DATETIME(3)  NULL,
  PRIMARY KEY (id)
);
INSERT IGNORE INTO _users_plan_backup_20261127 (id, plan, planExpiresAt)
  SELECT id, plan, planExpiresAt FROM users;

CREATE TABLE IF NOT EXISTS _payments_plan_backup_20261127 (
  id   VARCHAR(191) NOT NULL,
  plan VARCHAR(16)  NULL,
  PRIMARY KEY (id)
);
INSERT IGNORE INTO _payments_plan_backup_20261127 (id, plan)
  SELECT id, plan FROM payments;

CREATE TABLE IF NOT EXISTS _reviews_plan_backup_20261127 (
  id   VARCHAR(191) NOT NULL,
  plan VARCHAR(16)  NULL,
  PRIMARY KEY (id)
);
INSERT IGNORE INTO _reviews_plan_backup_20261127 (id, plan)
  SELECT id, plan FROM reviews;

CREATE TABLE IF NOT EXISTS _admin_audit_plan_backup_20261127 (
  id       VARCHAR(191) NOT NULL,
  fromPlan VARCHAR(16)  NULL,
  toPlan   VARCHAR(16)  NULL,
  PRIMARY KEY (id)
);
INSERT IGNORE INTO _admin_audit_plan_backup_20261127 (id, fromPlan, toPlan)
  SELECT id, fromPlan, toPlan FROM admin_audit;

-- ---------------------------------------------------------------------------
-- 1. Widen every Plan enum so old and new values coexist during the remap.
-- ---------------------------------------------------------------------------
ALTER TABLE users       MODIFY plan ENUM('FREE','TWO_MONTH','LIFETIME','ONE_MONTH','ONE_YEAR') NOT NULL DEFAULT 'FREE';
ALTER TABLE payments    MODIFY plan ENUM('FREE','TWO_MONTH','LIFETIME','ONE_MONTH','ONE_YEAR') NOT NULL;
ALTER TABLE reviews     MODIFY plan ENUM('FREE','TWO_MONTH','LIFETIME','ONE_MONTH','ONE_YEAR') NULL;
ALTER TABLE admin_audit MODIFY fromPlan ENUM('FREE','TWO_MONTH','LIFETIME','ONE_MONTH','ONE_YEAR') NULL;
ALTER TABLE admin_audit MODIFY toPlan   ENUM('FREE','TWO_MONTH','LIFETIME','ONE_MONTH','ONE_YEAR') NULL;

-- ---------------------------------------------------------------------------
-- 2. Remap rows. Lifetime holders get a 365-day term from now when they had
--    no expiry; time-boxed rows keep their remaining term.
-- ---------------------------------------------------------------------------
UPDATE users SET plan = 'ONE_MONTH' WHERE plan = 'TWO_MONTH';
UPDATE users SET plan = 'ONE_YEAR'  WHERE plan = 'LIFETIME';

UPDATE users
  SET planExpiresAt = DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 365 DAY)
  WHERE plan = 'ONE_YEAR' AND planExpiresAt IS NULL;

UPDATE users
  SET planExpiresAt = DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 30 DAY)
  WHERE plan = 'ONE_MONTH' AND planExpiresAt IS NULL;

UPDATE payments SET plan = 'ONE_MONTH' WHERE plan = 'TWO_MONTH';
UPDATE payments SET plan = 'ONE_YEAR'  WHERE plan = 'LIFETIME';
UPDATE reviews  SET plan = 'ONE_MONTH' WHERE plan = 'TWO_MONTH';
UPDATE reviews  SET plan = 'ONE_YEAR'  WHERE plan = 'LIFETIME';

UPDATE admin_audit SET fromPlan = 'ONE_MONTH' WHERE fromPlan = 'TWO_MONTH';
UPDATE admin_audit SET fromPlan = 'ONE_YEAR'  WHERE fromPlan = 'LIFETIME';
UPDATE admin_audit SET toPlan   = 'ONE_MONTH' WHERE toPlan = 'TWO_MONTH';
UPDATE admin_audit SET toPlan   = 'ONE_YEAR'  WHERE toPlan = 'LIFETIME';

-- ---------------------------------------------------------------------------
-- 3. Narrow the enums now that no legacy values remain.
-- ---------------------------------------------------------------------------
ALTER TABLE users       MODIFY plan ENUM('FREE','ONE_MONTH','ONE_YEAR') NOT NULL DEFAULT 'FREE';
ALTER TABLE payments    MODIFY plan ENUM('FREE','ONE_MONTH','ONE_YEAR') NOT NULL;
ALTER TABLE reviews     MODIFY plan ENUM('FREE','ONE_MONTH','ONE_YEAR') NULL;
ALTER TABLE admin_audit MODIFY fromPlan ENUM('FREE','ONE_MONTH','ONE_YEAR') NULL;
ALTER TABLE admin_audit MODIFY toPlan   ENUM('FREE','ONE_MONTH','ONE_YEAR') NULL;

ALTER TABLE admin_audit
  MODIFY action ENUM(
    'PLAN_CHANGED',
    'PASSWORD_RESET',
    'LICENSE_KEY_RESET',
    'USERNAME_CHANGED',
    'ACCOUNT_CREATED',
    'ACCOUNT_DISABLED',
    'ACCOUNT_ENABLED',
    'ACCOUNT_DELETED'
  ) NOT NULL;

-- ---------------------------------------------------------------------------
-- 4. Username + license-key authentication columns.
--    email becomes nullable; MySQL unique indexes allow multiple NULLs.
-- ---------------------------------------------------------------------------
ALTER TABLE users MODIFY email VARCHAR(191) NULL;
ALTER TABLE users
  ADD COLUMN username VARCHAR(64) NULL,
  ADD COLUMN licenseKeyHash VARCHAR(255) NULL;

CREATE UNIQUE INDEX users_username_key ON users (username);

-- Backfill a username from the local part of the email so existing accounts
-- can be handed a license key from /admin.
UPDATE users
  SET username = LOWER(
    CONCAT(
      LEFT(REGEXP_REPLACE(SUBSTRING_INDEX(email, '@', 1), '[^a-zA-Z0-9_.-]', ''), 48),
      '-',
      LEFT(MD5(id), 6)
    )
  )
  WHERE username IS NULL AND email IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 5. Referral requests captured from the public sign-up tab.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `referral_requests` (
  `id` VARCHAR(191) NOT NULL,
  `referrer` VARCHAR(191) NULL,
  `discoverySource` VARCHAR(191) NULL,
  `contactHint` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `referral_requests_createdAt_idx` (`createdAt`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
