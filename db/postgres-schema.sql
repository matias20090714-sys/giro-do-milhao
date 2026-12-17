-- Esquema de producción para PostgreSQL (Mercado Regulado Brasil - Lei 14.790/2023)
-- Notas:
-- 1. Todos los montos monetarios se almacenan en centavos (BIGINT) para evitar errores de punto flotante.
-- 2. El ledger de transacciones es inmutable (append-only) con constraint de saldo no negativo.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  cpf CHAR(11) NOT NULL UNIQUE,
  birth_date DATE NOT NULL,
  password_hash TEXT NOT NULL,
  kyc_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (kyc_status IN ('PENDING', 'IN_REVIEW', 'VERIFIED', 'REJECTED')),
  kyc_provider_ref TEXT,
  daily_deposit_limit_cents BIGINT NOT NULL DEFAULT 500000,
  self_excluded_until TIMESTAMPTZ,
  balance_cents BIGINT NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ip_address INET,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  type TEXT NOT NULL CHECK (type IN ('DEPOSIT_PIX', 'WITHDRAW_PIX', 'BET', 'WIN', 'BONUS', 'ROLLBACK')),
  amount_cents BIGINT NOT NULL,
  balance_after_cents BIGINT NOT NULL CHECK (balance_after_cents >= 0),
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'COMPLETED', 'FAILED', 'CANCELLED')),
  pix_txid TEXT UNIQUE,
  pix_e2e_id TEXT UNIQUE,
  pix_copy_paste TEXT,
  idempotency_key TEXT UNIQUE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE game_rounds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  game_code TEXT NOT NULL,
  bet_cents BIGINT NOT NULL CHECK (bet_cents > 0),
  payout_cents BIGINT NOT NULL CHECK (payout_cents >= 0),
  multiplier NUMERIC(8,2) NOT NULL DEFAULT 1.00,
  is_bonus_respin BOOLEAN NOT NULL DEFAULT FALSE,
  grid JSONB NOT NULL,
  winning_lines JSONB NOT NULL DEFAULT '[]'::jsonb,
  server_seed_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_transactions_user_created ON transactions(user_id, created_at DESC);
CREATE INDEX idx_game_rounds_user_created ON game_rounds(user_id, created_at DESC);
