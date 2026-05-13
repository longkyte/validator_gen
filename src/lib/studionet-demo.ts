import type { ContractConflictScore, DashboardOverview, Execution, ValidatorVote } from '@core/types';

const now = () => new Date().toISOString();

export const studionetDemoExecution: Execution = {
  id: '0x4108a523b54c63f5cb7e352152bc45d485ee402738b49e3ff1181a8cc1ee58e1',
  contractAddress: '0xdC079d09AF5083186c026056AFD920DFF2Ac3883',
  contractName: 'ConsensusWatchRegistry (Studionet deployment receipt)',
  txHash: '0x4108a523b54c63f5cb7e352152bc45d485ee402738b49e3ff1181a8cc1ee58e1',
  startedAt: now(),
  finalizedAt: now(),
  status: 'finalized',
  totalValidators: 5,
  agreedValidators: 5,
  dissentedValidators: 0,
  unknownValidators: 0,
  agreementRatio: 1,
  dissentRatio: 0,
};

export const studionetDemoVotes: ValidatorVote[] = [
  '0x4b9B14B8482D6b7c701f083C188A71b6c4Cc3D3f',
  '0xc61211f92c88D244F36CCe7C949d87999888fEae',
  '0x8150C953A49e9ab686DB8861e9088cA486784769',
  '0x2df38b4C0D12AaDC1b127B9cea20bdf1c3F81E0F',
  '0xbB604E3DF584d4cE34174A328d678e36c7Ba788e',
].map((validatorAddress, index) => ({
  id: `${studionetDemoExecution.id}-${index}`,
  executionId: studionetDemoExecution.id,
  validatorAddress,
  vote: 'agree',
  reason: 'Studionet deployment receipt consensus vote',
  timestamp: now(),
}));

export function isStudionetDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE === 'studionet';
}

export function getStudionetDemoOverview(): DashboardOverview {
  return {
    health: { status: 'green', reason: 'Studionet deployment receipt reached validator agreement' },
    avgAgreement24h: 1,
    executions24h: 1,
    activeValidators: studionetDemoVotes.length,
    hotContracts: 0,
    lastIndexedAt: now(),
    rpcStatus: 'connected',
  };
}

export function getStudionetDemoExecutions(): { executions: Execution[]; hotContracts: ContractConflictScore[] } {
  return {
    executions: [studionetDemoExecution],
    hotContracts: [
      {
        contractAddress: studionetDemoExecution.contractAddress,
        windowStart: now(),
        windowEnd: now(),
        executionCount: 1,
        dissentCount: 0,
        challengeCount: 0,
        avgDissentRatio: 0,
        score: 1,
      },
    ],
  };
}

export function getStudionetDemoDetail(id: string): { execution: Execution; votes: ValidatorVote[] } | null {
  if (id !== studionetDemoExecution.id) return null;
  return { execution: studionetDemoExecution, votes: studionetDemoVotes };
}
