-- Northbridge Lending — PostgreSQL schema v1.0
-- Money is integer cents. Rates are percent per year (numeric, 2dp).
-- Run: npm run migrate  (server/scripts/migrate.js) or psql -f schema.sql

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id                  UUID PRIMARY KEY,
  name                TEXT NOT NULL,
  email               TEXT NOT NULL UNIQUE,
  password_hash       TEXT NOT NULL,
  role                TEXT NOT NULL CHECK (role IN ('borrower', 'admin')) DEFAULT 'borrower',
  phone               TEXT NOT NULL DEFAULT '',
  employment_type     TEXT NOT NULL DEFAULT '' CHECK (employment_type IN ('', 'salaried', 'self-employed', 'business-owner', 'contract')),
  monthly_income_cents BIGINT NOT NULL DEFAULT 0 CHECK (monthly_income_cents >= 0),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS loans (
  id                      UUID PRIMARY KEY,
  borrower_id             UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  principal_cents         BIGINT NOT NULL CHECK (principal_cents >= 10000 AND principal_cents <= 10000000),
  annual_rate_pct         NUMERIC(5,2) NOT NULL CHECK (annual_rate_pct >= 0 AND annual_rate_pct <= 36),
  term_months             INTEGER NOT NULL CHECK (term_months >= 1 AND term_months <= 60),
  purpose                 TEXT NOT NULL,
  employment_type         TEXT NOT NULL,
  monthly_income_cents    BIGINT NOT NULL,
  monthly_payment_cents   BIGINT NOT NULL CHECK (monthly_payment_cents >= 0),
  total_interest_cents    BIGINT NOT NULL CHECK (total_interest_cents >= 0),
  total_payable_cents     BIGINT NOT NULL CHECK (total_payable_cents >= 0),
  fee_cents               BIGINT NOT NULL CHECK (fee_cents >= 0),
  status                  TEXT NOT NULL DEFAULT 'pending'
                            CHECK (status IN ('pending', 'approved', 'rejected', 'active', 'paid')),
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at              TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_loans_borrower ON loans (borrower_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_loans_status ON loans (status, created_at DESC);

CREATE TABLE IF NOT EXISTS installments (
  id               UUID PRIMARY KEY,
  loan_id          UUID NOT NULL REFERENCES loans (id) ON DELETE CASCADE,
  seq              INTEGER NOT NULL CHECK (seq >= 1),
  due_date         TIMESTAMPTZ NOT NULL,
  principal_cents  BIGINT NOT NULL CHECK (principal_cents >= 0),
  interest_cents   BIGINT NOT NULL CHECK (interest_cents >= 0),
  payment_cents    BIGINT NOT NULL CHECK (payment_cents >= 0),
  paid_cents       BIGINT NOT NULL DEFAULT 0 CHECK (paid_cents >= 0),
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid')),
  paid_at          TIMESTAMPTZ,
  UNIQUE (loan_id, seq)
);
CREATE INDEX IF NOT EXISTS idx_installments_loan ON installments (loan_id, seq);

CREATE TABLE IF NOT EXISTS payments (
  id               UUID PRIMARY KEY,
  loan_id          UUID NOT NULL REFERENCES loans (id) ON DELETE RESTRICT,
  installment_id   UUID REFERENCES installments (id) ON DELETE SET NULL,
  amount_cents     BIGINT NOT NULL CHECK (amount_cents > 0),
  method           TEXT NOT NULL,
  reference        TEXT NOT NULL DEFAULT '',
  recorded_by      UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  idempotency_key  TEXT UNIQUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id          UUID PRIMARY KEY,
  actor_id    UUID REFERENCES users (id) ON DELETE SET NULL,
  action      TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id   UUID,
  metadata    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs (entity_type, entity_id, created_at DESC);
