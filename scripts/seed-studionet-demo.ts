import { createDatabase } from '@db/database';
import { upsertExecutionWithVotes } from '@db/queries';
import type { Execution, ValidatorVote } from '@core/types';

const sqlitePath = process.env.SQLITE_PATH ?? './data/consensus-watch.sqlite';
const now = new Date().toISOString();
const executionId = '0x4108a523b54c63f5cb7e352152bc45d485ee402738b49e3ff1181a8cc1ee58e1';
const contractAddress = '0xdC079d09AF5083186c026056AFD920DFF2Ac3883';
const validators = [
  '0x4b9B14B8482D6b7c701f083C188A71b6c4Cc3D3f',
  '0xc61211f92c88D244F36CCe7C949d87999888fEae',
  '0x8150C953A49e9ab686DB8861e9088cA486784769',
  '0x2df38b4C0D12AaDC1b127B9cea20bdf1c3F81E0F',
  '0xbB604E3DF584d4cE34174A328d678e36c7Ba788e',
];

const execution: Execution = {
  id: executionId,
  contractAddress,
  contractName: 'ConsensusWatchRegistry (Studionet deployment receipt)',
  txHash: executionId,
  startedAt: now,
  finalizedAt: now,
  status: 'finalized',
  totalValidators: validators.length,
  agreedValidators: validators.length,
  dissentedValidators: 0,
  unknownValidators: 0,
  agreementRatio: 1,
  dissentRatio: 0,
};

const votes: ValidatorVote[] = validators.map((validatorAddress, index) => ({
  id: `${executionId}-${index}`,
  executionId,
  validatorAddress,
  vote: 'agree',
  reason: 'Studionet deployment receipt consensus vote',
  timestamp: now,
}));

const db = createDatabase(sqlitePath);
upsertExecutionWithVotes(db, execution, votes);
db.close();

console.log(`Seeded Studionet demo receipt into ${sqlitePath}`);
console.log(`Contract: ${contractAddress}`);
console.log(`Tx: ${executionId}`);
