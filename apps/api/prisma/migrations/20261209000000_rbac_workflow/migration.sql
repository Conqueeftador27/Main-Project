-- M2–M4: role/module access matrix, approval authority policies and
-- the multi-level cash loan / item financing workflow records.
-- Expand-only, mirroring the in-memory sandbox store. Production values
-- are pending Decision D-09 / counsel sign-off (SAMPLE values only).

-- Role/module access matrix (permission catalogue and per-role module levels).
CREATE TABLE IF NOT EXISTS "role_module_access" (
  "id" TEXT NOT NULL,
  "role_id" TEXT NOT NULL,
  "module_key" TEXT NOT NULL,
  "level" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "role_module_access_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "role_module_access_role_id_module_key_key" ON "role_module_access"("role_id", "module_key");
CREATE INDEX IF NOT EXISTS "role_module_access_module_key_idx" ON "role_module_access"("module_key");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'role_module_access_role_id_fkey') THEN
    ALTER TABLE "role_module_access"
      ADD CONSTRAINT "role_module_access_role_id_fkey"
      FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Approval authority policies: stage bands per workflow kind.
CREATE TABLE IF NOT EXISTS "approval_policies" (
  "id" TEXT NOT NULL,
  "entity_id" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "stage" TEXT NOT NULL,
  "role_code" TEXT NOT NULL,
  "min_amount_peso" DECIMAL(19,2) NOT NULL,
  "max_amount_peso" DECIMAL(19,2) NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "note" TEXT,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "approval_policies_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "approval_policies_entity_id_kind_stage_key" ON "approval_policies"("entity_id", "kind", "stage");
CREATE INDEX IF NOT EXISTS "approval_policies_entity_id_idx" ON "approval_policies"("entity_id");
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'approval_policies_entity_id_fkey') THEN
    ALTER TABLE "approval_policies"
      ADD CONSTRAINT "approval_policies_entity_id_fkey"
      FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Multi-level workflow applications (cash loans and item financing).
CREATE TABLE IF NOT EXISTS "workflow_applications" (
  "id" TEXT NOT NULL,
  "reference" TEXT NOT NULL,
  "entity_id" TEXT NOT NULL,
  "branch_id" TEXT,
  "kind" TEXT NOT NULL,
  "borrower_name" TEXT NOT NULL,
  "borrower_mobile" TEXT,
  "borrower_email" TEXT,
  "product_id" TEXT,
  "product_name" TEXT NOT NULL,
  "purpose" TEXT,
  "items" JSONB,
  "amount_peso" DECIMAL(19,2) NOT NULL,
  "months" INTEGER NOT NULL,
  "status" TEXT NOT NULL,
  "revision" INTEGER NOT NULL,
  "rejection_reason" TEXT,
  "return_reason" TEXT,
  "created_by_user_id" TEXT NOT NULL,
  "assigned_investigator_id" TEXT,
  "assigned_analyst_id" TEXT,
  "investigation" JSONB,
  "evaluation" JSONB,
  "manager_decision" JSONB,
  "final_decision" JSONB,
  "down_payment_confirmed_at" TIMESTAMP(3),
  "down_payment_reference" TEXT,
  "released_at" TIMESTAMP(3),
  "disbursed_at" TIMESTAMP(3),
  "disbursement_method" TEXT,
  "disbursement_destination" TEXT,
  "first_due_date" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "workflow_applications_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "workflow_applications_entity_id_status_idx" ON "workflow_applications"("entity_id", "status");
CREATE INDEX IF NOT EXISTS "workflow_applications_reference_idx" ON "workflow_applications"("reference");
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'workflow_applications_entity_id_fkey') THEN
    ALTER TABLE "workflow_applications"
      ADD CONSTRAINT "workflow_applications_entity_id_fkey"
      FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "workflow_actions" (
  "id" TEXT NOT NULL,
  "application_id" TEXT NOT NULL,
  "entity_id" TEXT NOT NULL,
  "stage" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "actor_user_id" TEXT,
  "actor_label" TEXT NOT NULL,
  "actor_role" TEXT,
  "comments" TEXT,
  "level" TEXT,
  "amount_peso" DECIMAL(19,2),
  "authority_limit_peso" DECIMAL(19,2),
  "ip_address" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "workflow_actions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "workflow_actions_application_id_created_at_idx" ON "workflow_actions"("application_id", "created_at");
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'workflow_actions_application_id_fkey') THEN
    ALTER TABLE "workflow_actions"
      ADD CONSTRAINT "workflow_actions_application_id_fkey"
      FOREIGN KEY ("application_id") REFERENCES "workflow_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "workflow_payments" (
  "id" TEXT NOT NULL,
  "application_id" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "amount_peso" DECIMAL(19,2) NOT NULL,
  "reference" TEXT NOT NULL,
  "method" TEXT NOT NULL,
  "recorded_by_user_id" TEXT,
  "recorded_by_label" TEXT,
  "paid_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "workflow_payments_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "workflow_payments_application_id_idx" ON "workflow_payments"("application_id");
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'workflow_payments_application_id_fkey') THEN
    ALTER TABLE "workflow_payments"
      ADD CONSTRAINT "workflow_payments_application_id_fkey"
      FOREIGN KEY ("application_id") REFERENCES "workflow_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
