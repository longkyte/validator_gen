import { calculateRatios } from '@core/metrics';
import type { Execution, ExecutionStatus, ValidatorVote, ValidatorVoteValue } from '@core/types';

interface RawVote {
  validator?: string;
  validatorAddress?: string;
  vote?: string;
  reason?: string;
  timestamp?: string;
}

interface RawGenLayerValidator {
  vote?: string;
  node_config?: {
    address?: string;
  };
}

interface RawGenLayerConsensusData {
  votes?: Record<string, string>;
  validators?: RawGenLayerValidator[];
}

interface RawGenLayerData {
  contract_address?: string;
}

interface RawGenLayerRound {
  round_validators?: string[];
  roundValidators?: string[];
  validator_votes_name?: string[];
  validatorVotesName?: string[];
}

interface RawBradburyValidatorVote {
  address?: string;
  vote?: string;
}

interface RawBradburyRound {
  round?: number;
  result?: string;
  validators?: RawBradburyValidatorVote[];
}

interface RawBradburyEnrichmentData {
  rounds?: RawBradburyRound[];
  transaction?: {
    result?: string;
    status?: string;
    recipient?: string;
    num_validators?: number;
    execution_result?: string;
  };
}

interface RawExecution {
  id?: string;
  executionId?: string;
  contractAddress?: string;
  contract?: string;
  contractName?: string;
  txHash?: string;
  blockNumber?: number;
  status?: string | number;
  statusName?: string;
  startedAt?: string;
  timestamp?: string;
  finalizedAt?: string;
  totalValidators?: number;
  votes?: RawVote[];
  hash?: string;
  from_address?: string;
  to_address?: string;
  recipient?: string;
  created_at?: string | Date;
  submission_timestamp?: number;
  transaction_type?: string;
  status_name?: string;
  result?: string | number;
  resultName?: string;
  result_name?: string;
  validators?: string[];
  data?: RawGenLayerData;
  consensus_data?: RawGenLayerConsensusData;
  last_round?: RawGenLayerRound;
  lastRound?: RawGenLayerRound;
  enrichment_data?: RawBradburyEnrichmentData;
}

export interface NormalizedExecutionResult {
  execution: Execution;
  votes: ValidatorVote[];
}

export function normalizeExecution(raw: RawExecution): NormalizedExecutionResult {
  const id = String(raw.id ?? raw.executionId ?? raw.hash ?? `${raw.contractAddress ?? raw.contract ?? raw.to_address ?? raw.recipient ?? 'unknown'}-${raw.txHash ?? raw.timestamp ?? Date.now()}`);
  const startedAt = normalizeTimestamp(raw.startedAt ?? raw.timestamp ?? raw.created_at ?? raw.submission_timestamp);
  const rawVotes = Array.isArray(raw.votes) ? raw.votes : extractGenLayerVotes(raw, id, startedAt);

  const votes: ValidatorVote[] = rawVotes
    .map((vote, index) => normalizeVote(vote, id, startedAt, index))
    .filter((vote): vote is ValidatorVote => vote !== null);

  const agreedValidators = votes.filter((vote) => vote.vote === 'agree').length;
  const dissentedValidators = votes.filter((vote) => vote.vote === 'dissent').length;
  const totalValidators = raw.totalValidators ?? raw.enrichment_data?.transaction?.num_validators ?? raw.validators?.length ?? votes.length;
  const unknownValidators = Math.max(totalValidators - agreedValidators - dissentedValidators, 0);
  const ratios = calculateRatios({ agreed: agreedValidators, dissented: dissentedValidators });
  const status = normalizeStatus(raw.statusName ?? raw.status_name ?? raw.enrichment_data?.transaction?.status ?? raw.status);

  return {
    execution: {
      id,
      contractAddress: String(raw.contractAddress ?? raw.contract ?? raw.data?.contract_address ?? raw.enrichment_data?.transaction?.recipient ?? raw.to_address ?? raw.recipient ?? 'unknown'),
      contractName: raw.contractName,
      txHash: raw.txHash ?? raw.hash,
      blockNumber: raw.blockNumber,
      startedAt,
      finalizedAt: raw.finalizedAt ?? (status === 'finalized' ? startedAt : undefined),
      status,
      totalValidators,
      agreedValidators,
      dissentedValidators,
      unknownValidators,
      agreementRatio: ratios.agreementRatio,
      dissentRatio: ratios.dissentRatio,
    },
    votes,
  };
}

function extractGenLayerVotes(raw: RawExecution, executionId: string, timestamp: string): RawVote[] {
  const reason = raw.resultName ?? raw.result_name ?? raw.result ?? raw.enrichment_data?.transaction?.result;
  const reasonText = reason !== undefined ? `GenLayer result: ${reason}` : 'GenLayer consensus vote';

  if (raw.enrichment_data?.rounds?.length) {
    return raw.enrichment_data.rounds.flatMap((round) => round.validators ?? []).map((validator) => ({
      validatorAddress: validator.address,
      vote: validator.vote,
      reason: reasonText,
      timestamp,
    }));
  }

  if (raw.consensus_data?.votes) {
    return Object.entries(raw.consensus_data.votes).map(([validatorAddress, vote]) => ({
      validatorAddress,
      vote,
      reason: reasonText,
      timestamp,
    }));
  }

  const lastRound = raw.last_round ?? raw.lastRound;
  const roundValidators = lastRound?.round_validators ?? lastRound?.roundValidators;
  const validatorVotesName = lastRound?.validator_votes_name ?? lastRound?.validatorVotesName;
  if (roundValidators?.length) {
    return roundValidators.map((validatorAddress, index) => ({
      validatorAddress,
      vote: validatorVotesName?.[index],
      reason: reasonText,
      timestamp,
    }));
  }

  if (raw.consensus_data?.validators?.length) {
    return raw.consensus_data.validators.map((validator) => ({
      validatorAddress: validator.node_config?.address,
      vote: validator.vote,
      reason: reasonText,
      timestamp,
    }));
  }

  return [];
}

function normalizeVote(raw: RawVote, executionId: string, fallbackTimestamp: string, index: number): ValidatorVote | null {
  const validatorAddress = raw.validatorAddress ?? raw.validator;
  if (!validatorAddress) return null;

  return {
    id: `${executionId}-${validatorAddress}-${index}`,
    executionId,
    validatorAddress,
    vote: normalizeVoteValue(raw.vote),
    reason: raw.reason,
    timestamp: raw.timestamp ?? fallbackTimestamp,
  };
}

function normalizeVoteValue(value: string | undefined): ValidatorVoteValue {
  const normalized = value?.toLowerCase();
  if (normalized === 'agree' || normalized === 'accepted' || normalized === 'yes' || normalized === 'finished_with_return') return 'agree';
  if (normalized === 'dissent' || normalized === 'rejected' || normalized === 'no' || normalized?.includes('timeout') || normalized === 'error') return 'dissent';
  return 'unknown';
}

function normalizeTimestamp(value: string | Date | number | undefined): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'number') return new Date(value * 1000).toISOString();
  return value ?? new Date().toISOString();
}

function normalizeStatus(value: string | number | undefined): ExecutionStatus {
  if (typeof value === 'number') return value === 7 ? 'finalized' : 'unknown';

  const normalized = value?.toLowerCase();
  if (normalized === 'pending' || normalized === 'finalized' || normalized === 'challenged') return normalized;
  if (normalized === 'accepted') return 'finalized';
  return 'unknown';
}



