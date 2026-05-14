import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { createClient } from 'genlayer-js';
import { studionet } from 'genlayer-js/chains';

import { isHexAddress } from './validation';

const execFileAsync = promisify(execFile);
const deployAddressPattern = /0x[a-fA-F0-9]{40}/;
const registryReadMethods = ['get_owner', 'get_project_name', 'get_dashboard_url', 'get_watched_contracts'] as const;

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
  const { stdout, stderr } = await execFileAsync('genlayer', [
    'deploy',
    '--contract',
    contractPath,
    '--rpc',
    rpcUrl,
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
