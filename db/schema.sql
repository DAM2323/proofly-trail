-- Proofly Trail: data model v1 (PostgreSQL)
-- Counterparty names are never stored in clear text: only a keyed HMAC-SHA256 hash.
-- Rows created for the demo carry is_synthetic = true.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT UNIQUE NOT NULL,
  full_name     TEXT,
  country       TEXT NOT NULL DEFAULT 'PE',
  is_synthetic  BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TYPE doc_kind   AS ENUM ('wallet_statement','payslip','utility_bill','rent_receipt','bank_statement');
CREATE TYPE doc_status AS ENUM ('uploaded','extracted','failed');

CREATE TABLE documents (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind          doc_kind NOT NULL,
  storage_path  TEXT NOT NULL,
  status        doc_status NOT NULL DEFAULT 'uploaded',
  is_synthetic  BOOLEAN NOT NULL DEFAULT false,   -- true for demo data
  extraction_json JSONB,                          -- validated AI output, counterparties already hashed
  uploaded_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TYPE tx_direction AS ENUM ('in','out');
CREATE TYPE tx_category  AS ENUM ('income','rent','utility','loan_payment','other');

CREATE TABLE transactions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id      UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  occurred_on      DATE NOT NULL,
  amount           NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  currency         CHAR(3) NOT NULL DEFAULT 'PEN',
  direction        tx_direction NOT NULL,
  category         tx_category NOT NULL DEFAULT 'other',
  counterparty_hash TEXT,
  raw_label        TEXT
);
CREATE INDEX ON transactions (user_id, occurred_on);

-- Recurring payments with a due date (rent, electricity, water, phone, internet, loan)
CREATE TABLE bill_payments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id   UUID REFERENCES documents(id) ON DELETE SET NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('rent','electricity','water','phone','internet','loan')),
  due_date      DATE NOT NULL,
  paid_date     DATE,
  amount        NUMERIC(12,2) NOT NULL CHECK (amount >= 0)
);

-- Report produced by the rules engine (versioned and reproducible)
CREATE TABLE reports (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version              INT NOT NULL,
  engine_version       TEXT NOT NULL,
  monthly_income       NUMERIC(12,2) NOT NULL,
  income_stability     NUMERIC(4,3) NOT NULL,   -- 0 to 1
  payment_compliance   NUMERIC(4,3),            -- 0 to 1, NULL when there are no bills to judge
  affordable_quota     NUMERIC(12,2) NOT NULL,
  explanation_json     JSONB NOT NULL,          -- why each number came out, plus engine params
  share_token          TEXT UNIQUE,
  share_expires_at     TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, version)
);

CREATE TABLE lenders (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name      TEXT NOT NULL,
  api_key_hash TEXT NOT NULL
);

CREATE TYPE request_status AS ENUM ('pending','approved','rejected','countered');

CREATE TABLE credit_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id     UUID NOT NULL REFERENCES reports(id),
  lender_id     UUID NOT NULL REFERENCES lenders(id),
  amount        NUMERIC(12,2) NOT NULL,
  term_months   INT NOT NULL,
  annual_rate   NUMERIC(5,2),
  status        request_status NOT NULL DEFAULT 'pending',
  decision_note TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at    TIMESTAMPTZ
);

CREATE TABLE appeals (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id   UUID NOT NULL REFERENCES reports(id),
  field       TEXT NOT NULL,           -- which figure is disputed
  explanation TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
  id         BIGSERIAL PRIMARY KEY,
  actor      TEXT NOT NULL,            -- user:<id> or lender:<id>
  action     TEXT NOT NULL,            -- report.shared, report.viewed, request.decided
  target_id  UUID,
  at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
