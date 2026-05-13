import { calculateConflictScore, calculateNetworkHealth } from '@core/metrics';
import type { ContractConflictScore, DashboardOverview, Execution, ValidatorVote } from '@core/types';
import type { SqliteDatabase } from './database';

export function upsertExecutionWithVotes(db: SqliteDatabase, execution: Execution, votes: ValidatorVote[]): void {
  const insertExecution = db.prepare(`
    INSERT OR REPLACE INTO executions (
      id, contract_address, contract_name, tx_hash, block_number, started_at, finalized_at, status,
      total_validators, agreed_validators, dissented_validators, unknown_validators, agreement_ratio, dissent_ratio
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertVote = db.prepare(`
    INSERT OR REPLACE INTO validator_votes (id, execution_id, validator_address, vote, reason, timestamp)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    insertExecution.run(
      execution.id,
      execution.contractAddress,
      execution.contractName ?? null,
      execution.txHash ?? null,
      execution.blockNumber ?? null,
      execution.startedAt,
      execution.finalizedAt ?? null,
      execution.status,
      execution.totalValidators,
      execution.agreedValidators,
      execution.dissentedValidators,
      execution.unknownValidators,
      execution.agreementRatio,
      execution.dissentRatio,
    );
    for (const vote of votes) insertVote.run(vote.id, vote.executionId, vote.validatorAddress, vote.vote, vote.reason ?? null, vote.timestamp);
    db.prepare('UPDATE indexer_status SET last_indexed_at = ?, rpc_status = ? WHERE id = 1').run(new Date().toISOString(), 'connected');
  });

  tx();
}

export function markRpcStatus(db: SqliteDatabase, status: 'connected' | 'disconnected' | 'unknown'): void {
  db.prepare('UPDATE indexer_status SET rpc_status = ? WHERE id = 1').run(status);
}

export function pruneOlderThan(db: SqliteDatabase, cutoff: Date): void {
  db.prepare('DELETE FROM executions WHERE started_at < ?').run(cutoff.toISOString());
}

export function listExecutions(db: SqliteDatabase, limit: number): Execution[] {
  const rows = db.prepare('SELECT * FROM executions ORDER BY started_at DESC LIMIT ?').all(limit) as ExecutionRow[];
  return rows.map(mapExecution);
}

export function getExecutionDetail(db: SqliteDatabase, id: string): { execution: Execution; votes: ValidatorVote[] } | null {
  const row = db.prepare('SELECT * FROM executions WHERE id = ?').get(id) as ExecutionRow | undefined;
  if (!row) return null;
  const votes = db.prepare('SELECT * FROM validator_votes WHERE execution_id = ? ORDER BY timestamp ASC').all(id) as VoteRow[];
  return { execution: mapExecution(row), votes: votes.map(mapVote) };
}

export function getOverview(db: SqliteDatabase, now: Date): DashboardOverview {
  const executions = listExecutions(db, 500).filter((execution) => now.getTime() - new Date(execution.startedAt).getTime() <= 24 * 60 * 60 * 1000);
  const activeValidators = new Set(
    (db.prepare('SELECT DISTINCT validator_address FROM validator_votes').all() as Array<{ validator_address: string }>).map((row) => row.validator_address),
  ).size;
  const status = db.prepare('SELECT last_indexed_at, rpc_status FROM indexer_status WHERE id = 1').get() as { last_indexed_at?: string; rpc_status: 'connected' | 'disconnected' | 'unknown' };
  const hotContracts = getHotContracts(db, now).filter((contract) => contract.score > 20).length;
  const avgAgreement24h = executions.length === 0 ? 0 : round(executions.reduce((sum, execution) => sum + execution.agreementRatio, 0) / executions.length);

  return {
    health: calculateNetworkHealth(executions, now),
    avgAgreement24h,
    executions24h: executions.length,
    activeValidators,
    hotContracts,
    lastIndexedAt: status.last_indexed_at,
    rpcStatus: status.rpc_status,
  };
}

export function getHotContracts(db: SqliteDatabase, now: Date): ContractConflictScore[] {
  const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const rows = db.prepare(`
    SELECT contract_address, COUNT(*) as execution_count, SUM(dissented_validators) as dissent_count,
      SUM(CASE WHEN status = 'challenged' THEN 1 ELSE 0 END) as challenge_count,
      AVG(dissent_ratio) as avg_dissent_ratio
    FROM executions
    WHERE started_at >= ?
    GROUP BY contract_address
  `).all(cutoff) as Array<{ contract_address: string; execution_count: number; dissent_count: number; challenge_count: number; avg_dissent_ratio: number }>;

  return rows
    .map((row) => ({
      contractAddress: row.contract_address,
      windowStart: cutoff,
      windowEnd: now.toISOString(),
      executionCount: row.execution_count,
      dissentCount: row.dissent_count,
      challengeCount: row.challenge_count,
      avgDissentRatio: round(row.avg_dissent_ratio),
      score: calculateConflictScore({
        executionCount: row.execution_count,
        dissentCount: row.dissent_count,
        challengeCount: row.challenge_count,
        avgDissentRatio: row.avg_dissent_ratio,
      }),
    }))
    .sort((a, b) => b.score - a.score);
}

interface ExecutionRow {
  id: string;
  contract_address: string;
  contract_name: string | null;
  tx_hash: string | null;
  block_number: number | null;
  started_at: string;
  finalized_at: string | null;
  status: Execution['status'];
  total_validators: number;
  agreed_validators: number;
  dissented_validators: number;
  unknown_validators: number;
  agreement_ratio: number;
  dissent_ratio: number;
}

interface VoteRow {
  id: string;
  execution_id: string;
  validator_address: string;
  vote: ValidatorVote['vote'];
  reason: string | null;
  timestamp: string;
}

function mapExecution(row: ExecutionRow): Execution {
  return {
    id: row.id,
    contractAddress: row.contract_address,
    contractName: row.contract_name ?? undefined,
    txHash: row.tx_hash ?? undefined,
    blockNumber: row.block_number ?? undefined,
    startedAt: row.started_at,
    finalizedAt: row.finalized_at ?? undefined,
    status: row.status,
    totalValidators: row.total_validators,
    agreedValidators: row.agreed_validators,
    dissentedValidators: row.dissented_validators,
    unknownValidators: row.unknown_validators,
    agreementRatio: row.agreement_ratio,
    dissentRatio: row.dissent_ratio,
  };
}

function mapVote(row: VoteRow): ValidatorVote {
  return {
    id: row.id,
    executionId: row.execution_id,
    validatorAddress: row.validator_address,
    vote: row.vote,
    reason: row.reason ?? undefined,
    timestamp: row.timestamp,
  };
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}
