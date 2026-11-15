-- Collapse Plan to FREE / TWO_MONTH / LIFETIME.
-- Run this BEFORE `prisma db push` narrows the enum.
-- Snapshot the current values so the remap can be rolled back if needed.

CREATE TABLE IF NOT EXISTS _users_plan_backup AS
  SELECT id, plan, planExpiresAt FROM users;
CREATE TABLE IF NOT EXISTS _payments_plan_backup AS
  SELECT id, plan FROM payments;
CREATE TABLE IF NOT EXISTS _reviews_plan_backup AS
  SELECT id, plan FROM reviews;

-- 1. Widen the enums so both old and new values are valid.
ALTER TABLE users    MODIFY plan ENUM('FREE','TESTER','BASIC','ADVANCED','PREMIUM','TWO_MONTH','LIFETIME') NOT NULL DEFAULT 'FREE';
ALTER TABLE payments MODIFY plan ENUM('FREE','TESTER','BASIC','ADVANCED','PREMIUM','TWO_MONTH','LIFETIME') NOT NULL;
ALTER TABLE reviews  MODIFY plan ENUM('FREE','TESTER','BASIC','ADVANCED','PREMIUM','TWO_MONTH','LIFETIME') NULL;

-- 2. Map legacy tiers onto the two new plans.
UPDATE users    SET plan='TWO_MONTH' WHERE plan='TESTER';
UPDATE users    SET plan='LIFETIME'  WHERE plan IN ('BASIC','ADVANCED','PREMIUM');
UPDATE payments SET plan='TWO_MONTH' WHERE plan='TESTER';
UPDATE payments SET plan='LIFETIME'  WHERE plan IN ('BASIC','ADVANCED','PREMIUM');
UPDATE reviews  SET plan='TWO_MONTH' WHERE plan='TESTER';
UPDATE reviews  SET plan='LIFETIME'  WHERE plan IN ('BASIC','ADVANCED','PREMIUM');
