import { describe, expect, it, vi } from 'vitest';
import { getBradburyExplorerExecutions, getBradburyExplorerOverview } from '@/lib/bradbury-explorer';

const explorerResponse = {
  transactions: [
    {
      hash: '0xbradbury',
      to_address: '0xcontract',
      status: 'accepted',
      submission_timestamp: 1778603475,
      validators: ['0x1', '0x2'],
      enrichment_data: {
        transaction: {
          result: 'majority_agree',
          status: 'accepted',
          recipient: '0xcontract',
          num_validators: 2,
        },
        rounds: [
          {
            validators: [
              { address: '0x1', vote: 'finished_with_return' },
              { address: '0x2', vote: 'leader_timeout' },
            ],
          },
        ],
      },
    },
  ],
};

describe('Bradbury explorer direct data source', () => {
  it('returns normalized executions and hot contracts from explorer transactions', async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => explorerResponse });

    const result = await getBradburyExplorerExecutions({ fetcher, now: new Date('2026-05-12T16:40:00.000Z') });

    expect(fetcher).toHaveBeenCalledWith('https://explorer-bradbury.genlayer.com/api/v1/transactions?page=1&page_size=25&statuses=accepted&statuses=finalized', { next: { revalidate: 5 } });
    expect(result.executions).toHaveLength(1);
    expect(result.executions[0]).toMatchObject({
      id: '0xbradbury',
      contractAddress: '0xcontract',
      totalValidators: 2,
      agreedValidators: 1,
      dissentedValidators: 1,
      agreementRatio: 0.5,
    });
    expect(result.hotContracts[0]).toMatchObject({ contractAddress: '0xcontract', executionCount: 1, dissentCount: 1 });
  });

  it('returns overview metrics from explorer transactions', async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => explorerResponse });

    const overview = await getBradburyExplorerOverview({ fetcher, now: new Date('2026-05-12T16:40:00.000Z') });

    expect(overview).toMatchObject({
      avgAgreement24h: 0.5,
      executions24h: 1,
      activeValidators: 2,
      rpcStatus: 'connected',
    });
    expect(overview.health.status).toBe('red');
  });
});

