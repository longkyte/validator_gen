import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

import { createClient } from 'genlayer-js';
import { studionet } from 'genlayer-js/chains';

import { isHexAddress } from './validation';

const execFileAsync = promisify(execFile);
const deployAddressPattern = /0x[a-fA-F0-9]{40}/;
const registryReadMethods = ['get_owner', 'get_project_name', 'get_dashboard_url', 'get_watched_contracts'] as const;
const contractsDir = path.resolve(process.cwd(), 'contracts');

export interface RegistryState {
  address: string;
  owner: string;
  projectName: string;
  dashboardUrl: string;
  watchedContracts: string[];
}

export interface RegistryClient {
  request(args: unknown): Promise<unknown>;
}

export interface DeployRegistryInput {
  rpcUrl: string;
  dashboardUrl?: string;
  projectName?: string;
  contractPath: string;
}

export interface RegistryDeployment {
  address?: string;
  stdout: string;
  stderr: string;
}

function validateDeployRpcUrl(rpcUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rpcUrl);
  } catch {
    throw new Error('Registry deploy RPC URL must be a valid URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Registry deploy RPC URL must use http: or https:.');
  }

  return parsed.toString();
}

function validateDeployContractPath(contractPath: string): string {
  const resolvedContractPath = path.resolve(process.cwd(), contractPath);
  const relativeToContracts = path.relative(contractsDir, resolvedContractPath);

  if (relativeToContracts.startsWith('..') || path.isAbsolute(relativeToContracts)) {
    throw new Error('Registry deploy contract path must resolve under the contracts directory.');
  }

  return resolvedContractPath;
}
function createRegistryClient(rpcUrl: string): RegistryClient {
  return createClient({ chain: { ...studionet, rpcUrls: { default: { http: [rpcUrl] } } } }) as unknown as RegistryClient;
}

async function callRegistryMethod(client: RegistryClient, registryAddress: string, method: (typeof registryReadMethods)[number]): Promise<unknown> {
  return client.request({ method: 'gen_call', params: [{ to: registryAddress, method, args: [] }] });
}

function readString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string') {
    throw new Error(`Registry ${fieldName} response must be a string.`);
  }
  return value;
}

function readWatchedContracts(value: unknown): string[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
    throw new Error('Registry watched contracts response must be an array of strings.');
  }
  return value;
}

export async function readRegistryState(rpcUrl: string, registryAddress: string, client: RegistryClient = createRegistryClient(rpcUrl)): Promise<RegistryState> {
  if (!isHexAddress(registryAddress)) {
    throw new Error('Registry contract address must be a valid 0x-prefixed 20-byte hex address.');
  }

  const [owner, projectName, dashboardUrl, watchedContracts] = await Promise.all(
    registryReadMethods.map((method) => callRegistryMethod(client, registryAddress, method)),
  );

  return {
    address: registryAddress,
    owner: readString(owner, 'owner'),
    projectName: readString(projectName, 'project name'),
    dashboardUrl: readString(dashboardUrl, 'dashboard URL'),
    watchedContracts: readWatchedContracts(watchedContracts),
  };
}

export async function deployRegistry({ rpcUrl, dashboardUrl = '', projectName = 'Validator Gen', contractPath }: DeployRegistryInput): Promise<RegistryDeployment> {
  const validatedRpcUrl = validateDeployRpcUrl(rpcUrl);
  const validatedContractPath = validateDeployContractPath(contractPath);

  const { stdout, stderr } = await execFileAsync('genlayer', [
    'deploy',
    '--contract',
    validatedContractPath,
    '--rpc',
    validatedRpcUrl,
    '--args',
    projectName,
    dashboardUrl,
  ], { timeout: 120_000, windowsHide: true });

  return {
    address: deployAddressPattern.exec(`${stdout}\n${stderr}`)?.[0],
    stdout,
    stderr,
  };
}
