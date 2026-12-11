-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('borrower', 'lender');

-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('pending_verification', 'active', 'suspended');

-- CreateEnum
CREATE TYPE "KycDocumentType" AS ENUM ('gov_id', 'selfie', 'proof_of_income', 'proof_of_address', 'business_permit', 'other');

-- CreateEnum
CREATE TYPE "KycDocumentStatus" AS ENUM ('pending', 'verified', 'rejected');

-- CreateEnum
CREATE TYPE "ConsentPurpose" AS ENUM ('service', 'bureau', 'marketing', 'device_permissions');

-- CreateEnum
CREATE TYPE "PrivacyRequestType" AS ENUM ('access', 'rectification', 'erasure', 'portability', 'objection');

-- CreateEnum
CREATE TYPE "PrivacyRequestStatus" AS ENUM ('received', 'acknowledged', 'in_progress', 'completed', 'refused');

-- CreateEnum
CREATE TYPE "ProductKind" AS ENUM ('cash', 'item');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('active', 'archived');

-- CreateEnum
CREATE TYPE "InterestMethod" AS ENUM ('outstanding_balance', 'flat');

-- CreateEnum
CREATE TYPE "TermsVersionStatus" AS ENUM ('draft', 'active', 'superseded');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('draft', 'submitted', 'offer_ready', 'approved', 'rejected', 'appeal_review');

-- CreateEnum
CREATE TYPE "AffordabilityResult" AS ENUM ('pass', 'fail');

-- CreateEnum
CREATE TYPE "ApprovalDecision" AS ENUM ('approved', 'rejected');

-- CreateEnum
CREATE TYPE "LoanAccountStatus" AS ENUM ('pending_disbursement', 'active', 'paid');

-- CreateEnum
CREATE TYPE "DisbursementKind" AS ENUM ('loan', 'merchant_payout', 'lender_withdrawal');

-- CreateEnum
CREATE TYPE "DisbursementStatus" AS ENUM ('pending', 'confirmed', 'failed');

-- CreateEnum
CREATE TYPE "PaymentChannel" AS ENUM ('gcash', 'maya', 'bank');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'successful', 'failed', 'reversed');

-- CreateEnum
CREATE TYPE "MerchantStatus" AS ENUM ('active', 'suspended');

-- CreateEnum
CREATE TYPE "CatalogCategory" AS ENUM ('Gadgets', 'Appliances');

-- CreateEnum
CREATE TYPE "CatalogStatus" AS ENUM ('active', 'archived');

-- CreateEnum
CREATE TYPE "ItemFinancingStatus" AS ENUM ('pending_delivery', 'delivered', 'owned');

-- CreateEnum
CREATE TYPE "ComplaintStatus" AS ENUM ('received', 'acknowledged', 'in_investigation', 'resolved', 'escalated');

-- CreateEnum
CREATE TYPE "CollectionCaseStatus" AS ENUM ('open', 'closed');

-- CreateEnum
CREATE TYPE "ListingKind" AS ENUM ('cash', 'item');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('pending', 'active', 'suspended', 'fully_funded', 'closed');

-- CreateEnum
CREATE TYPE "ParticipationStatus" AS ENUM ('active', 'refunded');

-- CreateTable
CREATE TABLE "persons" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "legal_name" TEXT NOT NULL,
    "date_of_birth" DATE,
    "mobile" TEXT,
    "email" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "persons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "type" "AccountType" NOT NULL,
    "status" "AccountStatus" NOT NULL DEFAULT 'pending_verification',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kyc_documents" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "account_id" TEXT,
    "doc_type" "KycDocumentType" NOT NULL,
    "file_name" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "content_hash" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "status" "KycDocumentStatus" NOT NULL DEFAULT 'pending',
    "rejection_reason" TEXT,
    "reviewed_by_user_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kyc_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "privacy_consents" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "purpose" "ConsentPurpose" NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "notice_version" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'api',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "privacy_consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "privacy_notices" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "effective_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "privacy_notices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "privacy_requests" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "requester_user_id" TEXT NOT NULL,
    "type" "PrivacyRequestType" NOT NULL,
    "status" "PrivacyRequestStatus" NOT NULL DEFAULT 'received',
    "message" TEXT,
    "outcome_note" TEXT,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "due_at" TIMESTAMP(3) NOT NULL,
    "acknowledged_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "privacy_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "breach_incidents" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "subjects_affected" INTEGER NOT NULL,
    "detected_at" TIMESTAMP(3) NOT NULL,
    "created_by_user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "breach_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "breach_incident_steps" (
    "id" TEXT NOT NULL,
    "incident_id" TEXT NOT NULL,
    "step_key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "breach_incident_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "processed_webhook_events" (
    "event_id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "processed_webhook_events_pkey" PRIMARY KEY ("event_id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "ProductKind" NOT NULL,
    "status" "ProductStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_terms_versions" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "version_label" TEXT NOT NULL,
    "min_amount_peso" DECIMAL(19,4) NOT NULL,
    "max_amount_peso" DECIMAL(19,4) NOT NULL,
    "allowed_terms_months" INTEGER[],
    "interest_method" "InterestMethod" NOT NULL,
    "nominal_monthly_rate_percent" DECIMAL(19,4) NOT NULL,
    "fee_percent" DECIMAL(19,4) NOT NULL,
    "late_penalty_monthly_percent" DECIMAL(19,4) NOT NULL,
    "status" "TermsVersionStatus" NOT NULL DEFAULT 'draft',
    "effective_from" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_terms_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disclosure_statements" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "terms_version_id" TEXT NOT NULL,
    "amount_peso" DECIMAL(19,4) NOT NULL,
    "months" INTEGER NOT NULL,
    "finance_charge_peso" DECIMAL(19,4) NOT NULL,
    "total_payable_peso" DECIMAL(19,4) NOT NULL,
    "nir_monthly_percent" DECIMAL(19,4) NOT NULL,
    "eir_monthly_percent" DECIMAL(19,4) NOT NULL,
    "monthly_payment_peso" DECIMAL(19,4) NOT NULL,
    "coverage_covered" BOOLEAN NOT NULL,
    "coverage_reason" TEXT NOT NULL,
    "caps_allowed" BOOLEAN NOT NULL,
    "content_hash" TEXT NOT NULL,
    "acknowledged_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "disclosure_statements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disclosure_schedule_rows" (
    "id" TEXT NOT NULL,
    "disclosure_id" TEXT NOT NULL,
    "schedule_index" INTEGER NOT NULL,
    "due_date" DATE NOT NULL,
    "principal_due" DECIMAL(19,4) NOT NULL,
    "interest_due" DECIMAL(19,4) NOT NULL,
    "fee_due" DECIMAL(19,4) NOT NULL,
    "total_due" DECIMAL(19,4) NOT NULL,

    CONSTRAINT "disclosure_schedule_rows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_applications" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "created_by_user_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "terms_version_id" TEXT NOT NULL,
    "amount_peso" DECIMAL(19,4) NOT NULL,
    "months" INTEGER NOT NULL,
    "purpose" TEXT,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'draft',
    "quote_snapshot" JSONB NOT NULL,
    "disclosure_id" TEXT,
    "affordability_assessment_id" TEXT,
    "rejection_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loan_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_status_history" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "from_status" "ApplicationStatus",
    "to_status" "ApplicationStatus" NOT NULL,
    "actor_user_id" TEXT NOT NULL,
    "actor_label" TEXT NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "affordability_assessments" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "monthly_income_peso" DECIMAL(19,4) NOT NULL,
    "existing_debts_peso" DECIMAL(19,4) NOT NULL,
    "living_expenses_peso" DECIMAL(19,4) NOT NULL,
    "disposable_capacity_peso" DECIMAL(19,4) NOT NULL,
    "monthly_payment_peso" DECIMAL(19,4) NOT NULL,
    "result" "AffordabilityResult" NOT NULL,
    "reason_codes" TEXT[],
    "rule_set_version" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "affordability_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_records" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "step_order" INTEGER NOT NULL,
    "approver_user_id" TEXT NOT NULL,
    "approver_label" TEXT NOT NULL,
    "decision" "ApprovalDecision" NOT NULL,
    "reason" TEXT,
    "amount_peso" DECIMAL(19,4) NOT NULL,
    "limit_check" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "approval_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_accounts" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "terms_version_id" TEXT NOT NULL,
    "disclosure_id" TEXT NOT NULL,
    "principal_peso" DECIMAL(19,4) NOT NULL,
    "months" INTEGER NOT NULL,
    "status" "LoanAccountStatus" NOT NULL DEFAULT 'pending_disbursement',
    "disbursed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loan_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_schedule_rows" (
    "id" TEXT NOT NULL,
    "loan_account_id" TEXT NOT NULL,
    "schedule_index" INTEGER NOT NULL,
    "due_date" DATE NOT NULL,
    "principal_due" DECIMAL(19,4) NOT NULL,
    "interest_due" DECIMAL(19,4) NOT NULL,
    "fee_due" DECIMAL(19,4) NOT NULL,
    "total_due" DECIMAL(19,4) NOT NULL,

    CONSTRAINT "loan_schedule_rows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disbursements" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "kind" "DisbursementKind" NOT NULL,
    "loan_account_id" TEXT,
    "item_financing_id" TEXT,
    "amount_peso" DECIMAL(19,4) NOT NULL,
    "method" "PaymentChannel" NOT NULL,
    "destination_masked" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'sandbox',
    "provider_ref" TEXT NOT NULL,
    "status" "DisbursementStatus" NOT NULL DEFAULT 'pending',
    "initiated_by_user_id" TEXT NOT NULL,
    "confirmed_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_at" TIMESTAMP(3),

    CONSTRAINT "disbursements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "loan_account_id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "amount_peso" DECIMAL(19,4) NOT NULL,
    "channel" "PaymentChannel" NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'sandbox',
    "provider_ref" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'pending',
    "checkout_url" TEXT,
    "checkout_provider_ref" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_allocations" (
    "id" TEXT NOT NULL,
    "payment_id" TEXT NOT NULL,
    "schedule_index" INTEGER NOT NULL,
    "principal_peso" DECIMAL(19,4) NOT NULL,
    "interest_peso" DECIMAL(19,4) NOT NULL,
    "fee_peso" DECIMAL(19,4) NOT NULL,

    CONSTRAINT "payment_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "merchants" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "permit_ref" TEXT,
    "payout_account_masked" TEXT,
    "status" "MerchantStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "merchants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog_items" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "merchant_id" TEXT,
    "name" TEXT NOT NULL,
    "category" "CatalogCategory" NOT NULL,
    "cash_price_peso" DECIMAL(19,4) NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "status" "CatalogStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "catalog_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_financings" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "catalog_item_id" TEXT NOT NULL,
    "application_id" TEXT,
    "loan_account_id" TEXT,
    "disclosure_id" TEXT,
    "cash_price_peso" DECIMAL(19,4) NOT NULL,
    "amount_financed_peso" DECIMAL(19,4) NOT NULL,
    "months" INTEGER NOT NULL,
    "status" "ItemFinancingStatus" NOT NULL DEFAULT 'pending_delivery',
    "delivered_at" TIMESTAMP(3),
    "ownership_transferred_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "item_financings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaints" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "person_id" TEXT,
    "category" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" "ComplaintStatus" NOT NULL DEFAULT 'received',
    "suspended_charges" BOOLEAN NOT NULL DEFAULT false,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ack_due_at" TIMESTAMP(3) NOT NULL,
    "resolve_due_at" TIMESTAMP(3) NOT NULL,
    "acknowledged_at" TIMESTAMP(3),
    "resolved_at" TIMESTAMP(3),
    "resolution_note" TEXT,

    CONSTRAINT "complaints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection_cases" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "loan_account_id" TEXT NOT NULL,
    "bucket" TEXT NOT NULL,
    "assigned_to_user_id" TEXT,
    "status" "CollectionCaseStatus" NOT NULL DEFAULT 'open',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "collection_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection_activities" (
    "id" TEXT NOT NULL,
    "case_id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "template_code" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "actor_user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "collection_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listings" (
    "id" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "kind" "ListingKind" NOT NULL,
    "title" TEXT NOT NULL,
    "amount_peso" DECIMAL(19,4) NOT NULL,
    "months" INTEGER NOT NULL,
    "risk_label" TEXT,
    "status" "ListingStatus" NOT NULL DEFAULT 'pending',
    "created_by_user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lender_participations" (
    "id" TEXT NOT NULL,
    "listing_id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "amount_peso" DECIMAL(19,4) NOT NULL,
    "status" "ParticipationStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lender_participations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "persons_user_id_key" ON "persons"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "accounts_person_id_entity_id_type_key" ON "accounts"("person_id", "entity_id", "type");

-- CreateIndex
CREATE INDEX "kyc_documents_entity_id_status_idx" ON "kyc_documents"("entity_id", "status");

-- CreateIndex
CREATE INDEX "privacy_consents_person_id_entity_id_purpose_created_at_idx" ON "privacy_consents"("person_id", "entity_id", "purpose", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "privacy_notices_entity_id_version_key" ON "privacy_notices"("entity_id", "version");

-- CreateIndex
CREATE INDEX "privacy_requests_entity_id_status_idx" ON "privacy_requests"("entity_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "breach_incident_steps_incident_id_step_key_key" ON "breach_incident_steps"("incident_id", "step_key");

-- CreateIndex
CREATE UNIQUE INDEX "products_entity_id_code_key" ON "products"("entity_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "disclosure_schedule_rows_disclosure_id_schedule_index_key" ON "disclosure_schedule_rows"("disclosure_id", "schedule_index");

-- CreateIndex
CREATE UNIQUE INDEX "loan_applications_disclosure_id_key" ON "loan_applications"("disclosure_id");

-- CreateIndex
CREATE UNIQUE INDEX "loan_applications_affordability_assessment_id_key" ON "loan_applications"("affordability_assessment_id");

-- CreateIndex
CREATE INDEX "loan_applications_entity_id_status_created_at_idx" ON "loan_applications"("entity_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "application_status_history_application_id_created_at_idx" ON "application_status_history"("application_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "loan_accounts_application_id_key" ON "loan_accounts"("application_id");

-- CreateIndex
CREATE UNIQUE INDEX "loan_schedule_rows_loan_account_id_schedule_index_key" ON "loan_schedule_rows"("loan_account_id", "schedule_index");

-- CreateIndex
CREATE INDEX "disbursements_entity_id_status_idx" ON "disbursements"("entity_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "disbursements_provider_provider_ref_key" ON "disbursements"("provider", "provider_ref");

-- CreateIndex
CREATE UNIQUE INDEX "payments_idempotency_key_key" ON "payments"("idempotency_key");

-- CreateIndex
CREATE INDEX "payments_loan_account_id_status_idx" ON "payments"("loan_account_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "payments_provider_provider_ref_key" ON "payments"("provider", "provider_ref");

-- CreateIndex
CREATE INDEX "complaints_entity_id_status_ack_due_at_idx" ON "complaints"("entity_id", "status", "ack_due_at");

-- CreateIndex
CREATE INDEX "notifications_person_id_created_at_idx" ON "notifications"("person_id", "created_at");

-- AddForeignKey
ALTER TABLE "persons" ADD CONSTRAINT "persons_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kyc_documents" ADD CONSTRAINT "kyc_documents_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kyc_documents" ADD CONSTRAINT "kyc_documents_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "privacy_consents" ADD CONSTRAINT "privacy_consents_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "privacy_consents" ADD CONSTRAINT "privacy_consents_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "privacy_notices" ADD CONSTRAINT "privacy_notices_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "privacy_requests" ADD CONSTRAINT "privacy_requests_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "privacy_requests" ADD CONSTRAINT "privacy_requests_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "breach_incidents" ADD CONSTRAINT "breach_incidents_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "breach_incident_steps" ADD CONSTRAINT "breach_incident_steps_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "breach_incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_terms_versions" ADD CONSTRAINT "product_terms_versions_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disclosure_statements" ADD CONSTRAINT "disclosure_statements_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disclosure_statements" ADD CONSTRAINT "disclosure_statements_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disclosure_statements" ADD CONSTRAINT "disclosure_statements_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disclosure_statements" ADD CONSTRAINT "disclosure_statements_terms_version_id_fkey" FOREIGN KEY ("terms_version_id") REFERENCES "product_terms_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disclosure_schedule_rows" ADD CONSTRAINT "disclosure_schedule_rows_disclosure_id_fkey" FOREIGN KEY ("disclosure_id") REFERENCES "disclosure_statements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_applications" ADD CONSTRAINT "loan_applications_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_applications" ADD CONSTRAINT "loan_applications_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_applications" ADD CONSTRAINT "loan_applications_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_applications" ADD CONSTRAINT "loan_applications_terms_version_id_fkey" FOREIGN KEY ("terms_version_id") REFERENCES "product_terms_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_applications" ADD CONSTRAINT "loan_applications_disclosure_id_fkey" FOREIGN KEY ("disclosure_id") REFERENCES "disclosure_statements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_applications" ADD CONSTRAINT "loan_applications_affordability_assessment_id_fkey" FOREIGN KEY ("affordability_assessment_id") REFERENCES "affordability_assessments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_status_history" ADD CONSTRAINT "application_status_history_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "loan_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affordability_assessments" ADD CONSTRAINT "affordability_assessments_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "loan_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_records" ADD CONSTRAINT "approval_records_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "loan_applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_accounts" ADD CONSTRAINT "loan_accounts_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_accounts" ADD CONSTRAINT "loan_accounts_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "loan_applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_accounts" ADD CONSTRAINT "loan_accounts_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_accounts" ADD CONSTRAINT "loan_accounts_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_accounts" ADD CONSTRAINT "loan_accounts_terms_version_id_fkey" FOREIGN KEY ("terms_version_id") REFERENCES "product_terms_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_accounts" ADD CONSTRAINT "loan_accounts_disclosure_id_fkey" FOREIGN KEY ("disclosure_id") REFERENCES "disclosure_statements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_schedule_rows" ADD CONSTRAINT "loan_schedule_rows_loan_account_id_fkey" FOREIGN KEY ("loan_account_id") REFERENCES "loan_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disbursements" ADD CONSTRAINT "disbursements_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disbursements" ADD CONSTRAINT "disbursements_loan_account_id_fkey" FOREIGN KEY ("loan_account_id") REFERENCES "loan_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disbursements" ADD CONSTRAINT "disbursements_item_financing_id_fkey" FOREIGN KEY ("item_financing_id") REFERENCES "item_financings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_loan_account_id_fkey" FOREIGN KEY ("loan_account_id") REFERENCES "loan_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "merchants" ADD CONSTRAINT "merchants_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_items" ADD CONSTRAINT "catalog_items_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_items" ADD CONSTRAINT "catalog_items_merchant_id_fkey" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_financings" ADD CONSTRAINT "item_financings_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_financings" ADD CONSTRAINT "item_financings_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_financings" ADD CONSTRAINT "item_financings_catalog_item_id_fkey" FOREIGN KEY ("catalog_item_id") REFERENCES "catalog_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_financings" ADD CONSTRAINT "item_financings_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "loan_applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_financings" ADD CONSTRAINT "item_financings_loan_account_id_fkey" FOREIGN KEY ("loan_account_id") REFERENCES "loan_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_financings" ADD CONSTRAINT "item_financings_disclosure_id_fkey" FOREIGN KEY ("disclosure_id") REFERENCES "disclosure_statements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_cases" ADD CONSTRAINT "collection_cases_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_cases" ADD CONSTRAINT "collection_cases_loan_account_id_fkey" FOREIGN KEY ("loan_account_id") REFERENCES "loan_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_activities" ADD CONSTRAINT "collection_activities_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "collection_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_activities" ADD CONSTRAINT "collection_activities_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_entity_id_fkey" FOREIGN KEY ("entity_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lender_participations" ADD CONSTRAINT "lender_participations_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lender_participations" ADD CONSTRAINT "lender_participations_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

