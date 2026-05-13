export const schema = `
CREATE TABLE IF NOT EXISTS executions (
  id TEXT PRIMARY KEY,
  contract_address TEXT NOT NULL,
  contract_name TEXT,
  tx_hash TEXT,
  block_number INTEGER,
  started_at TEXT NOT NULL,
  finalized_at TEXT,
  status TEXT NOT NULL,
  total_validators INTEGER NOT NULL,
  agreed_validators INTEGER NOT NULL,
  dissented_validators INTEGER NOT NULL,
  unknown_validators INTEGER NOT NULL,
  agreement_ratio REAL NOT NULL,
  dissent_ratio REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS validator_votes (
  id TEXT PRIMARY KEY,
  execution_id TEXT NOT NULL,
  validator_address TEXT NOT NULL,
  vote TEXT NOT NULL,
  reason TEXT,
  timestamp TEXT NOT NULL,
  FOREIGN KEY (execution_id) REFERENCES executions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS indexer_status (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_indexed_at TEXT,
  rpc_status TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_executions_started_at ON executions(started_at);
CREATE INDEX IF NOT EXISTS idx_executions_contract ON executions(contract_address);
CREATE INDEX IF NOT EXISTS idx_votes_execution ON validator_votes(execution_id);
`;
