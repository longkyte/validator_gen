import { isHexAddress, isTxHash } from './validation';

export class BrowserWriteUnsupportedError extends Error {
  constructor() {
    super('The connected wallet client does not expose a real GenLayer browser write method. Update genlayer-js/wagmi integration before submitting watched contract updates.');
    this.name = 'BrowserWriteUnsupportedError';
  }
}

export interface AddWatchedContractInput {
  registryAddress: string;
  contractAddress: string;
  walletClient: unknown;
}

export interface BrowserWriteResult {
  txHash?: string;
}

interface WriteContractWalletClient {
  writeContract(args: { address: string; functionName: string; args: string[] }): Promise<unknown>;
}

function hasWriteContract(walletClient: unknown): walletClient is WriteContractWalletClient {
  return typeof walletClient === 'object'
    && walletClient !== null
    && 'writeContract' in walletClient
    && typeof walletClient.writeContract === 'function';
}

export async function addWatchedContractWithWallet({ registryAddress, contractAddress, walletClient }: AddWatchedContractInput): Promise<BrowserWriteResult> {
  if (!isHexAddress(registryAddress)) throw new Error('Registry contract address must be a valid 0x-prefixed 20-byte hex address.');
  if (!isHexAddress(contractAddress)) throw new Error('Watched contract address must be a valid 0x-prefixed 20-byte hex address.');

  if (!hasWriteContract(walletClient)) {
    throw new BrowserWriteUnsupportedError();
  }

  const result = await walletClient.writeContract({
    address: registryAddress,
    functionName: 'add_watched_contract',
    args: [contractAddress.toLowerCase()],
  });

  if (typeof result !== 'string' || !isTxHash(result)) {
    throw new Error('GenLayer wallet write did not return a valid transaction hash.');
  }

  return { txHash: result };
}
