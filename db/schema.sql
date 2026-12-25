-- Proofly Trail: data model v1 (PostgreSQL 13+; gen_random_uuid is built in)
-- Counterparty names are never stored in clear text: only a keyed HMAC-SHA256 hash.
-- Original uploaded files are not stored: only the validated values extracted from them.
-- Rows created for the demo carry is_synthetic = true.
-- Idempotent: safe to run more than once.

CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT UNIQUE NOT NULL,
  full_name     TEXT,
  country       TEXT NOT NULL DEFAULT 'PE',
  is_synthetic  BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$ BEGIN
  CREATE TYPE doc_kind AS ENUM ('wallet_statement','payslip','utility_bill','rent_receipt','bank_statement');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE doc_status AS ENUM ('uploaded','extracted','failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS documents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind            doc_kind NOT NULL,
  title           TEXT NOT NULL,
  storage_path    TEXT,                            -- NULL: the original file is not kept
  status          doc_status NOT NULL DEFAULT 'uploaded',
  is_synthetic    BOOLEAN NOT NULL DEFAULT false,
  extraction_json JSONB,                           -- validated AI output, counterparties already hashed
  error_message   TEXT,
  uploaded_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS documents_user_idx ON documents (user_id);

DO $$ BEGIN
  CREATE TYPE tx_direction AS ENUM ('in','out');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE tx_category AS ENUM ('income','rent','utility','loan_payment','other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS transactions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id       UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  occurred_on       DATE NOT NULL,
  amount            NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  currency          CHAR(3) NOT NULL DEFAULT 'PEN',
  direction         tx_direction NOT NULL,
  category          tx_category NOT NULL DEFAULT 'other',
  counterparty_hash TEXT,
  raw_label         TEXT
);
CREATE INDEX IF NOT EXISTS transactions_user_date_idx ON transactions (user_id, occurred_on);

-- Recurring payments with a due date
CREATE TABLE IF NOT EXISTS bill_payments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id   UUID REFERENCES documents(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL CHECK (kind IN ('rent','electricity','water','phone','internet','loan')),
  due_date      DATE NOT NULL,
  paid_date     DATE,
  amount        NUMERIC(12,2) NOT NULL CHECK (amount >= 0)
);
CREATE INDEX IF NOT EXISTS bill_payments_user_idx ON bill_payments (user_id);

-- Columns added after v1. Checked first, so a normal start takes no table lock.
--   documents.file_hash: keyed hash of the file, to refuse the same file twice (the file itself is not kept)
--   bill_payments.reference_hash: keyed hash of the bill number, to spot one bill used for two months
--   users.declared_debt: monthly loan payments the person declared; NULL means not answered
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'documents' AND column_name = 'file_hash') THEN
    ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_hash TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'bill_payments' AND column_name = 'reference_hash') THEN
    ALTER TABLE bill_payments ADD COLUMN IF NOT EXISTS reference_hash TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'users' AND column_name = 'declared_debt') THEN
    ALTER TABLE users ADD COLUMN IF NOT EXISTS declared_debt NUMERIC(12,2) CHECK (declared_debt >= 0);
  END IF;
END $$;

-- Report produced by the rules engine (versioned and reproducible)
CREATE TABLE IF NOT EXISTS reports (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version              INT NOT NULL,
  engine_version       TEXT NOT NULL,
  currency             CHAR(3) NOT NULL DEFAULT 'PEN',
  monthly_income       NUMERIC(12,2) NOT NULL,
  income_stability     NUMERIC(4,3) NOT NULL,   -- 0 to 1
  payment_compliance   NUMERIC(4,3),            -- 0 to 1, NULL when there are no bills to judge
  affordable_quota     NUMERIC(12,2) NOT NULL,
  explanation_json     JSONB NOT NULL,          -- full engine output: explanations, monthly buckets, params, flags
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, version)
);

CREATE TABLE IF NOT EXISTS lenders (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL UNIQUE,
  api_key_hash  TEXT,                     -- reserved for lender API access; not used by the demo console
  is_synthetic  BOOLEAN NOT NULL DEFAULT false
);

-- A share link: one report, one lender, an expiry. Only the SHA-256 of the token is stored.
CREATE TABLE IF NOT EXISTS report_shares (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id     UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  lender_id     UUID NOT NULL REFERENCES lenders(id),
  token_hash    TEXT NOT NULL UNIQUE,
  expires_at    TIMESTAMPTZ NOT NULL,
  revoked_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$ BEGIN
  CREATE TYPE request_status AS ENUM ('pending','approved','rejected','countered');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS credit_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id     UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  lender_id     UUID NOT NULL REFERENCES lenders(id),
  share_id      UUID REFERENCES report_shares(id) ON DELETE SET NULL,
  amount        NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  term_months   INT NOT NULL CHECK (term_months BETWEEN 1 AND 120),
  annual_rate   NUMERIC(5,2) CHECK (annual_rate BETWEEN 0 AND 200),
  status        request_status NOT NULL DEFAULT 'pending',
  decision_note TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at    TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS appeals (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id   UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  field       TEXT NOT NULL,           -- which figure is disputed
  explanation TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','rejected')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id         BIGSERIAL PRIMARY KEY,
  actor      TEXT NOT NULL,            -- user:<id> or lender:<id>
  action     TEXT NOT NULL,            -- report.created, report.shared, report.viewed, request.decided, appeal.created
  user_id    UUID REFERENCES users(id) ON DELETE CASCADE,   -- whose data the action touched
  target_id  UUID,
  detail     JSONB,
  at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_log_user_idx ON audit_log (user_id, at DESC);

-- Synthetic demo lenders (invented names).
INSERT INTO lenders (name, is_synthetic) VALUES
  ('Andes Community Credit (demo)', true),
  ('Northbridge Microloans (demo)', true)
ON CONFLICT (name) DO NOTHING;
