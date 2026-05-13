import { describe, expect, it } from 'vitest';
import { normalizeExecution } from './normalize';

describe('normalizeExecution', () => {
  it('normalizes validator vote data when available', () => {
    const result = normalizeExecution({
      id: 'exec-1',
      contractAddress: '0xabc',
      txHash: '0xtx',
      blockNumber: 10,
      status: 'finalized',
      startedAt: '2026-05-12T10:00:00.000Z',
      votes: [
        { validator: '0x1', vote: 'agree', timestamp: '2026-05-12T10:00:01.000Z' },
        { validator: '0x2', vote: 'dissent', reason: 'different LLM result', timestamp: '2026-05-12T10:00:02.000Z' },
      ],
    });

    expect(result.execution).toMatchObject({
      id: 'exec-1',
      contractAddress: '0xabc',
      totalValidators: 2,
      agreedValidators: 1,
      dissentedValidators: 1,
      unknownValidators: 0,
      agreementRatio: 0.5,
      dissentRatio: 0.5,
    });
    expect(result.votes).toHaveLength(2);
    expect(result.votes[1].reason).toBe('different LLM result');
  });

  it('normalizes Studionet transaction receipts with consensus votes', () => {
    const result = normalizeExecution({
      hash: '0xtx',
      to_address: '0xcontract',
      created_at: '2026-05-12T10:00:00.000Z',
      status_name: 'FINALIZED',
      result_name: 'MAJORITY_AGREE',
      consensus_data: {
        votes: {
          '0x1': 'agree',
          '0x2': 'AGREE',
          '0x3': 'dissent',
        },
      },
    });

    expect(result.execution).toMatchObject({
      id: '0xtx',
      contractAddress: '0xcontract',
      txHash: '0xtx',
      status: 'finalized',
      totalValidators: 3,
      agreedValidators: 2,
      dissentedValidators: 1,
      agreementRatio: 0.667,
    });
    expect(result.votes.map((vote) => vote.vote)).toEqual(['agree', 'agree', 'dissent']);
    expect(result.votes[0].reason).toBe('GenLayer result: MAJORITY_AGREE');
  });

  it('normalizes genlayer-js Studionet transaction shape', () => {
    const result = normalizeExecution({
      hash: '0xtx',
      recipient: '0xcontract',
      created_at: new Date('2026-05-12T10:00:00.000Z'),
      status: 7,
      statusName: 'FINALIZED',
      result: 6,
      consensus_data: {
        votes: {
          '0x1': 'agree',
          '0x2': 'agree',
        },
      },
    });

    expect(result.execution).toMatchObject({
      id: '0xtx',
      contractAddress: '0xcontract',
      txHash: '0xtx',
      status: 'finalized',
      totalValidators: 2,
      agreedValidators: 2,
      dissentedValidators: 0,
      agreementRatio: 1,
    });
    expect(result.votes).toHaveLength(2);
    expect(result.votes[0].reason).toBe('GenLayer result: 6');
  });

  it('normalizes Bradbury explorer transaction vote enrichment', () => {
    const result = normalizeExecution({
      hash: '0xbradbury',
      to_address: '0xcontract',
      status: 'accepted',
      submission_timestamp: 1778603475,
      transaction_type: 'CONTRACT_CALL',
      validators: ['0x1', '0x2'],
      enrichment_data: {
        transaction: {
          result: 'majority_agree',
          status: 'accepted',
          recipient: '0xcontract',
          num_validators: 2,
          execution_result: 'finished_with_return',
        },
        rounds: [
          {
            round: 0,
            result: 'majority_agree',
            validators: [
              { address: '0x1', vote: 'finished_with_return' },
              { address: '0x2', vote: 'leader_timeout' },
            ],
          },
        ],
      },
    });

    expect(result.execution).toMatchObject({
      id: '0xbradbury',
      contractAddress: '0xcontract',
      txHash: '0xbradbury',
      status: 'finalized',
      totalValidators: 2,
      agreedValidators: 1,
      dissentedValidators: 1,
      agreementRatio: 0.5,
    });
    expect(result.execution.startedAt).toBe('2026-05-12T16:31:15.000Z');
    expect(result.votes.map((vote) => vote.vote)).toEqual(['agree', 'dissent']);
    expect(result.votes[0].reason).toBe('GenLayer result: majority_agree');
  });

  it('records unknown validator counts when vote detail is missing', () => {
    const result = normalizeExecution({
      id: 'exec-2',
      contractAddress: '0xdef',
      status: 'pending',
      startedAt: '2026-05-12T10:00:00.000Z',
      totalValidators: 5,
    });

    expect(result.execution).toMatchObject({
      totalValidators: 5,
      agreedValidators: 0,
      dissentedValidators: 0,
      unknownValidators: 5,
      agreementRatio: 0,
      dissentRatio: 0,
    });
    expect(result.votes).toEqual([]);
  });
});


