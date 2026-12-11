-- Rollback for 20261208000000_employee_accounts (manual drill only).
-- PostgreSQL cannot remove a value from an enum, so 'deactivated' remains.
-- Run this only on a disposable database after taking a backup.

DROP TABLE IF EXISTS "password_reset_tokens";
DROP TABLE IF EXISTS "login_history";

DROP INDEX IF EXISTS "audit_logs_actor_user_id_created_at_idx";
ALTER TABLE "audit_logs" DROP COLUMN IF EXISTS "request_id";
ALTER TABLE "audit_logs" DROP COLUMN IF EXISTS "user_agent";
ALTER TABLE "audit_logs" DROP COLUMN IF EXISTS "ip_address";

DROP INDEX IF EXISTS "user_sessions_family_id_idx";
ALTER TABLE "user_sessions" DROP COLUMN IF EXISTS "user_agent";
ALTER TABLE "user_sessions" DROP COLUMN IF EXISTS "ip_address";
ALTER TABLE "user_sessions" DROP COLUMN IF EXISTS "revoked_reason";
ALTER TABLE "user_sessions" DROP COLUMN IF EXISTS "last_seen_at";
ALTER TABLE "user_sessions" DROP COLUMN IF EXISTS "absolute_expires_at";
ALTER TABLE "user_sessions" DROP COLUMN IF EXISTS "family_id";

ALTER TABLE "user_entity_roles" DROP COLUMN IF EXISTS "valid_to";
ALTER TABLE "user_entity_roles" DROP COLUMN IF EXISTS "valid_from";
ALTER TABLE "user_entity_roles" DROP COLUMN IF EXISTS "status";
ALTER TABLE "user_entity_roles" DROP COLUMN IF EXISTS "job_title";
ALTER TABLE "user_entity_roles" DROP COLUMN IF EXISTS "department";
ALTER TABLE "user_entity_roles" DROP COLUMN IF EXISTS "employee_no";

DROP INDEX IF EXISTS "users_username_key";
ALTER TABLE "users" DROP COLUMN IF EXISTS "deactivated_by_user_id";
ALTER TABLE "users" DROP COLUMN IF EXISTS "deactivated_at";
ALTER TABLE "users" DROP COLUMN IF EXISTS "created_by_user_id";
ALTER TABLE "users" DROP COLUMN IF EXISTS "last_login_at";
ALTER TABLE "users" DROP COLUMN IF EXISTS "lock_reason";
ALTER TABLE "users" DROP COLUMN IF EXISTS "locked_by_user_id";
ALTER TABLE "users" DROP COLUMN IF EXISTS "locked_at";
ALTER TABLE "users" DROP COLUMN IF EXISTS "login_locked_until";
ALTER TABLE "users" DROP COLUMN IF EXISTS "failed_login_attempts";
ALTER TABLE "users" DROP COLUMN IF EXISTS "password_changed_at";
ALTER TABLE "users" DROP COLUMN IF EXISTS "must_change_password";
ALTER TABLE "users" DROP COLUMN IF EXISTS "password_hash_history";
ALTER TABLE "users" DROP COLUMN IF EXISTS "kind";
ALTER TABLE "users" DROP COLUMN IF EXISTS "employee_no";
ALTER TABLE "users" DROP COLUMN IF EXISTS "last_name";
ALTER TABLE "users" DROP COLUMN IF EXISTS "middle_name";
ALTER TABLE "users" DROP COLUMN IF EXISTS "first_name";
ALTER TABLE "users" DROP COLUMN IF EXISTS "username";
