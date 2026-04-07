-- Financial Dashboard Database Schema
-- This schema supports two accounts: Zai and Uut

-- Accounts table (predefined accounts, no user authentication)
CREATE TABLE IF NOT EXISTS accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('zai', 'uut')),
  currency TEXT NOT NULL DEFAULT 'IDR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Wallets table
CREATE TABLE IF NOT EXISTS wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'IDR',
  balance DECIMAL(20, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Transactions table
CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  wallet_id UUID NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  category TEXT NOT NULL,
  amount DECIMAL(20, 2) NOT NULL,
  note TEXT,
  transaction_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Budgets table
CREATE TABLE IF NOT EXISTS budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'IDR',
  monthly_limit DECIMAL(20, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(account_id, category)
);

-- BTC Purchases table (ZAI only)
CREATE TABLE IF NOT EXISTS btc_purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  amount_idr DECIMAL(20, 2) NOT NULL,
  btc_price_usd DECIMAL(20, 2) NOT NULL,
  btc_amount DECIMAL(20, 8) NOT NULL,
  purchase_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Portfolio Assets table (ZAI only)
CREATE TABLE IF NOT EXISTS portfolio_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('crypto', 'saham', 'reksadana', 'obligasi', 'dana_darurat')),
  quantity DECIMAL(20, 8) NOT NULL,
  buy_price DECIMAL(20, 2) NOT NULL,
  current_price DECIMAL(20, 2),
  currency TEXT NOT NULL DEFAULT 'IDR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_wallets_account ON wallets(account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_account ON transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_budgets_account ON budgets(account_id);
CREATE INDEX IF NOT EXISTS idx_btc_purchases_account ON btc_purchases(account_id);
CREATE INDEX IF NOT EXISTS idx_portfolio_assets_account ON portfolio_assets(account_id);

-- Insert the two predefined accounts: Zai and Uut
INSERT INTO accounts (id, name, type, currency)
VALUES 
  ('00000000-0000-0000-0000-000000000001', 'Zai', 'zai', 'IDR'),
  ('00000000-0000-0000-0000-000000000002', 'Uut', 'uut', 'IDR')
ON CONFLICT (name) DO NOTHING;

-- Insert default wallets for each account
INSERT INTO wallets (account_id, name, currency, balance)
VALUES 
  ('00000000-0000-0000-0000-000000000001', 'Cash', 'IDR', 5000000),
  ('00000000-0000-0000-0000-000000000001', 'Bank BCA', 'IDR', 15000000),
  ('00000000-0000-0000-0000-000000000002', 'Cash', 'IDR', 2000000),
  ('00000000-0000-0000-0000-000000000002', 'Bank Mandiri', 'IDR', 8000000)
ON CONFLICT DO NOTHING;
