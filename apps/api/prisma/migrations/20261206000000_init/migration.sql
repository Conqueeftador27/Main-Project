-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "EntityType" AS ENUM ('lending_company', 'financing_company', 'cooperative');

-- CreateEnum
CREATE TYPE "EntityStatus" AS ENUM ('sandbox', 'active', 'suspended', 'deferred');

-- CreateEnum
CREATE TYPE "Regulator" AS ENUM ('SEC', 'CDA');

-- CreateEnum
CREATE TYPE "LicenseStatus" AS ENUM ('sandbox_only', 'not_registered', 'active', 'suspended', 'revoked');

-- CreateEnum
CREATE TYPE "OlpStatus" AS ENUM ('sandbox_only', 'registered', 'delisted', 'retired');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('active', 'suspended');

-- CreateTable
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "legal_name" TEXT NOT NULL,
    "type" "EntityType" NOT NULL,
    "status" "EntityStatus" NOT NULL DEFAULT 'sandbox',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Manila',
    "complaints_email" TEXT,
    "support_phone" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entity_licenses" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "regulator" "Regulator" NOT NULL,
    "registration_number" TEXT NOT NULL,
    "certificate_number" TEXT NOT NULL,
    "capital_tier_peso" DECIMAL(19,4),
    "status" "LicenseStatus" NOT NULL DEFAULT 'sandbox_only',
    "effective_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "entity_licenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "olp_registrations" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "brand_name" TEXT NOT NULL,
    "app_id" TEXT,
    "domains" TEXT[],
    "store_links" TEXT[],
    "disclosure_date" TIMESTAMP(3) NOT NULL,
    "lock_in_ends_at" TIMESTAMP(3) NOT NULL,
    "status" "OlpStatus" NOT NULL DEFAULT 'sandbox_only',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "olp_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT,
    "mobile" TEXT,
    "display_name" TEXT NOT NULL,
    "password_hash" TEXT,
    "totp_secret" TEXT,
    "totp_enabled_at" TIMESTAMP(3),
    "status" "UserStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT NOT NULL,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" TEXT NOT NULL,
    "permission_id" TEXT NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "user_entity_roles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "branch_id" TEXT,

    CONSTRAINT "user_entity_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_limits" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "role_code" TEXT NOT NULL,
    "max_amount_peso" DECIMAL(19,4) NOT NULL,
    "co_approval_threshold_peso" DECIMAL(19,4),

    CONSTRAINT "approval_limits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "refresh_token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "rotated_from_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_challenges" (
    "id" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "purpose" TEXT NOT NULL DEFAULT 'login',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "consumed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT,
    "actor_user_id" TEXT,
    "actor_label" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "record_type" TEXT NOT NULL,
    "record_id" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "entity_licenses_entity_id_regulator_key" ON "entity_licenses"("entity_id", "regulator");

-- CreateIndex
CREATE INDEX "olp_registrations_entity_id_idx" ON "olp_registrations"("entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "olp_registrations_entity_id_brand_name_key" ON "olp_registrations"("entity_id", "brand_name");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_mobile_key" ON "users"("mobile");

-- CreateIndex
CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

-- CreateIndex
CREATE INDEX "user_entity_roles_entity_id_idx" ON "user_entity_roles"("entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_entity_roles_user_id_entity_id_role_id_key" ON "user_entity_roles"("user_id", "entity_id", "role_id");

-- CreateIndex
CREATE UNIQUE INDEX "approval_limits_entity_id_role_code_key" ON "approval_limits"("entity_id", "role_code");

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_refresh_token_hash_key" ON "user_sessions"("refresh_token_hash");

-- CreateIndex
CREATE INDEX "user_sessions_user_id_idx" ON "user_sessions"("user_id");

-- CreateIndex
CREATE INDEX "otp_challenges_mobile_purpose_idx" ON "otp_challenges"("mobile", "purpose");

-- CreateIndex
CREATE INDEX "audit_logs_entity_id_created_at_idx" ON "audit_logs"("entity_id", "created_at");

-- AddForeignKey
ALTER TABLE "entity_licenses" ADD CONSTRAINT "entity_licenses_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "olp_registrations" ADD CONSTRAINT "olp_registrations_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_entity_roles" ADD CONSTRAINT "user_entity_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_entity_roles" ADD CONSTRAINT "user_entity_roles_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_entity_roles" ADD CONSTRAINT "user_entity_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_limits" ADD CONSTRAINT "approval_limits_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

