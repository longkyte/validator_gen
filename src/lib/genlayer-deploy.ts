import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const deployAddressPattern = /0x[a-fA-F0-9]{40}/;
const contractsDirName = 'contracts';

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
  const normalized = contractPath.replace(/\\/g, '/');
  if (path.isAbsolute(contractPath) || normalized.includes('..') || normalized.startsWith('/')) {
    throw new Error('Registry deploy contract path must resolve under the contracts directory.');
  }

  const relativeContractPath = normalized.startsWith(`${contractsDirName}/`)
    ? normalized.slice(contractsDirName.length + 1)
    : normalized;

  if (!relativeContractPath || relativeContractPath.startsWith('/') || relativeContractPath.includes('..')) {
    throw new Error('Registry deploy contract path must resolve under the contracts directory.');
  }

  return path.join(process.cwd(), contractsDirName, relativeContractPath);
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
