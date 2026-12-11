-- M1 employee accounts and authentication hardening (expand-only).
-- Safe to run before the API switches from the in-memory sandbox: every
-- statement only adds columns, tables, indexes, or nullable/defaulted data.

ALTER TYPE "UserStatus" ADD VALUE IF NOT EXISTS 'deactivated';

-- Identity and employment profile.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "username" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "first_name" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "middle_name" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "last_name" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "employee_no" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'employee';
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_hash_history" JSONB;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "must_change_password" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_changed_at" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "failed_login_attempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "login_locked_until" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "locked_at" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "locked_by_user_id" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "lock_reason" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "last_login_at" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "created_by_user_id" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "deactivated_at" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "deactivated_by_user_id" TEXT;

-- Existing borrower logins are identified by their role, then usernames are
-- generated from the email local part with a collision-safe numeric suffix.
UPDATE "users" u
SET "kind" = 'borrower'
WHERE u."id" IN (
  SELECT uer."user_id"
  FROM "user_entity_roles" uer
  JOIN "roles" r ON r."id" = uer."role_id"
  WHERE r."code" = 'borrower'
);

WITH base AS (
  SELECT
    "id",
    CASE
      WHEN length(regexp_replace(lower(split_part(coalesce("email", ''), '@', 1)), '[^a-z0-9._-]', '', 'g')) >= 3
        THEN regexp_replace(lower(split_part(coalesce("email", ''), '@', 1)), '[^a-z0-9._-]', '', 'g')
      ELSE 'user-' || substr("id", 1, 8)
    END AS candidate
  FROM "users"
  WHERE "username" IS NULL
), numbered AS (
  SELECT "id", candidate, row_number() OVER (PARTITION BY candidate ORDER BY "id") AS rn
  FROM base
)
UPDATE "users" u
SET "username" = CASE WHEN n.rn = 1 THEN n.candidate ELSE n.candidate || '.' || n.rn END
FROM numbered n
WHERE u."id" = n."id";

CREATE UNIQUE INDEX IF NOT EXISTS "users_username_key" ON "users"("username");

-- Employment data belongs to the entity assignment, not the global login.
ALTER TABLE "user_entity_roles" ADD COLUMN IF NOT EXISTS "employee_no" TEXT;
ALTER TABLE "user_entity_roles" ADD COLUMN IF NOT EXISTS "department" TEXT;
ALTER TABLE "user_entity_roles" ADD COLUMN IF NOT EXISTS "job_title" TEXT;
ALTER TABLE "user_entity_roles" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'active';
ALTER TABLE "user_entity_roles" ADD COLUMN IF NOT EXISTS "valid_from" TIMESTAMP(3);
ALTER TABLE "user_entity_roles" ADD COLUMN IF NOT EXISTS "valid_to" TIMESTAMP(3);

-- Session idle/absolute expiry, family rotation and request metadata.
ALTER TABLE "user_sessions" ADD COLUMN IF NOT EXISTS "family_id" TEXT;
ALTER TABLE "user_sessions" ADD COLUMN IF NOT EXISTS "absolute_expires_at" TIMESTAMP(3);
ALTER TABLE "user_sessions" ADD COLUMN IF NOT EXISTS "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "user_sessions" ADD COLUMN IF NOT EXISTS "revoked_reason" TEXT;
ALTER TABLE "user_sessions" ADD COLUMN IF NOT EXISTS "ip_address" TEXT;
ALTER TABLE "user_sessions" ADD COLUMN IF NOT EXISTS "user_agent" TEXT;

CREATE INDEX IF NOT EXISTS "user_sessions_family_id_idx" ON "user_sessions"("family_id");

-- Append-only login attempts: successes and every failure reason.
CREATE TABLE IF NOT EXISTS "login_history" (
  "id" TEXT NOT NULL,
  "user_id" TEXT,
  "username_attempted" TEXT NOT NULL,
  "method" TEXT NOT NULL,
  "success" BOOLEAN NOT NULL,
  "failure_reason" TEXT,
  "ip_address" TEXT,
  "user_agent" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "login_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "login_history_user_id_created_at_idx" ON "login_history"("user_id", "created_at");
CREATE INDEX IF NOT EXISTS "login_history_username_attempted_created_at_idx" ON "login_history"("username_attempted", "created_at");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'login_history_user_id_fkey') THEN
    ALTER TABLE "login_history"
      ADD CONSTRAINT "login_history_user_id_fkey"
      FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Single-use, hashed password reset tokens.
CREATE TABLE IF NOT EXISTS "password_reset_tokens" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "token_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "used_at" TIMESTAMP(3),
  "requested_by_user_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");
CREATE INDEX IF NOT EXISTS "password_reset_tokens_user_id_expires_at_idx" ON "password_reset_tokens"("user_id", "expires_at");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'password_reset_tokens_user_id_fkey') THEN
    ALTER TABLE "password_reset_tokens"
      ADD CONSTRAINT "password_reset_tokens_user_id_fkey"
      FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Audit request metadata.
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "ip_address" TEXT;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "user_agent" TEXT;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "request_id" TEXT;

CREATE INDEX IF NOT EXISTS "audit_logs_actor_user_id_created_at_idx" ON "audit_logs"("actor_user_id", "created_at");
