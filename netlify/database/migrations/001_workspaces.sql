CREATE TABLE IF NOT EXISTS receipt_workspaces (
  token_hash TEXT PRIMARY KEY,
  document JSONB NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (CURRENT_TIMESTAMP + INTERVAL '7 days'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS receipt_workspaces_expiry ON receipt_workspaces (expires_at);
