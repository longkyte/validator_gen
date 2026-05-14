'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useAccount, useWalletClient } from 'wagmi';
import {
  fetchRegistry,
  trackExecutionTxHash,
  type RegistryResponse,
} from '@/lib/api-client';
import { shortAddress } from '@/lib/format';
import { addWatchedContractWithWallet } from '@/lib/genlayer-browser-write';
import { isHexAddress, isTxHash } from '@/lib/validation';

interface ContractControlCenterProps {
  onIndexedExecution: () => void;
}

const inputClassName = 'w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-cyan-300/70 disabled:cursor-not-allowed disabled:opacity-50';
const buttonClassName = 'rounded-xl border border-cyan-300/40 bg-cyan-300/10 px-4 py-2 text-sm font-semibold text-cyan-50 transition hover:border-cyan-200/70 hover:bg-cyan-300/20 disabled:cursor-not-allowed disabled:opacity-50';
const secondaryButtonClassName = 'rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50';

function statusMessage(response: RegistryResponse | null): string {
  if (!response) return 'Registry state has not loaded yet.';
  if (response.status === 'ready') return 'Registry is ready.';
  if (response.status === 'error') return response.message;
  return 'Registry setup needs attention.';
}

export function ContractControlCenter({ onIndexedExecution }: ContractControlCenterProps) {
  const { address, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();
  const [registryResponse, setRegistryResponse] = useState<RegistryResponse | null>(null);
  const [registryLoading, setRegistryLoading] = useState(true);
  const [registryError, setRegistryError] = useState<string | null>(null);
  const registryRequestIdRef = useRef(0);
  const [watchedAddress, setWatchedAddress] = useState('');
  const [watchedAddressError, setWatchedAddressError] = useState<string | null>(null);
  const [watchedAddressMessage, setWatchedAddressMessage] = useState<string | null>(null);
  const [watchedAddressLoading, setWatchedAddressLoading] = useState(false);
  const [txHash, setTxHash] = useState('');
  const [operatorSecret, setOperatorSecret] = useState('');
  const [txLoading, setTxLoading] = useState(false);
  const [txMessage, setTxMessage] = useState<string | null>(null);
  const [txError, setTxError] = useState<string | null>(null);

  const loadRegistry = useCallback(async () => {
    const requestId = registryRequestIdRef.current + 1;
    registryRequestIdRef.current = requestId;
    setRegistryLoading(true);
    setRegistryError(null);
    try {
      const response = await fetchRegistry();
      if (registryRequestIdRef.current !== requestId) return;
      setRegistryResponse(response);
    } catch (error) {
      if (registryRequestIdRef.current !== requestId) return;
      setRegistryError(error instanceof Error ? error.message : 'Failed to load registry.');
    } finally {
      if (registryRequestIdRef.current === requestId) setRegistryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRegistry();
    return () => {
      registryRequestIdRef.current += 1;
    };
  }, [loadRegistry]);

  async function handleAddWatchedContract(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWatchedAddressError(null);
    setWatchedAddressMessage(null);

    const trimmedWatchedAddress = watchedAddress.trim();
    if (!isHexAddress(trimmedWatchedAddress)) {
      setWatchedAddressError('Enter a valid 0x-prefixed 20-byte contract address.');
      return;
    }

    if (registryResponse?.status !== 'ready') {
      setWatchedAddressError('Registry must be ready before adding a watched contract.');
      return;
    }

    if (!isConnected || !address || !walletClient) {
      setWatchedAddressError('Connect the owner wallet before adding a watched contract.');
      return;
    }

    if (address.toLowerCase() !== registryResponse.registry.owner.toLowerCase()) {
      setWatchedAddressError('Connect the owner wallet before adding a watched contract.');
      return;
    }

    setWatchedAddressLoading(true);
    try {
      const result = await addWatchedContractWithWallet({
        registryAddress: registryResponse.registry.address,
        contractAddress: trimmedWatchedAddress,
        walletClient,
      });
      setWatchedAddress('');
      setWatchedAddressMessage(result.txHash ? `Watched contract submitted in transaction ${result.txHash}.` : 'Watched contract submitted.');
      await loadRegistry();
    } catch (error) {
      setWatchedAddressError(error instanceof Error ? error.message : 'Failed to add watched contract.');
    } finally {
      setWatchedAddressLoading(false);
    }
  }

  async function handleTrackTxHash(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTxMessage(null);
    setTxError(null);

    const trimmedTxHash = txHash.trim();
    const trimmedOperatorSecret = operatorSecret.trim();
    if (!trimmedOperatorSecret) {
      setTxError('Enter the operator secret configured as GENLAYER_INDEX_SECRET.');
      return;
    }

    if (!isTxHash(trimmedTxHash)) {
      setTxError('Enter a valid 0x-prefixed 32-byte transaction hash.');
      return;
    }

    setTxLoading(true);
    try {
      const response = await trackExecutionTxHash(trimmedTxHash, trimmedOperatorSecret);
      if (response.status === 'indexed') {
        setTxMessage('Transaction indexed and dashboard refresh requested.');
        onIndexedExecution();
        return;
      }
      setTxError(response.message);
    } catch (error) {
      setTxError(error instanceof Error ? error.message : 'Failed to track transaction hash.');
    } finally {
      setTxLoading(false);
    }
  }

  const watchedContracts = registryResponse?.status === 'ready' ? registryResponse.registry.watchedContracts : [];

  return (
    <section className="mt-6 rounded-3xl border border-slate-800 bg-slate-950/70 p-5 shadow-2xl shadow-slate-950/40 backdrop-blur">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-cyan-200/80">Contract Control Center</p>
          <h2 className="mt-2 text-2xl font-black text-white">Registry and indexing controls</h2>
          <p className="mt-2 text-sm text-slate-400">Use real API endpoints to inspect the registry and index a known execution transaction. Registry deployment must run server-side or from the CLI.</p>
        </div>
        <button className={secondaryButtonClassName} disabled={registryLoading} onClick={() => void loadRegistry()} type="button">
          {registryLoading ? 'Refreshing…' : 'Refresh registry'}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Wallet</p>
          <p className="mt-2 text-sm text-slate-200">{isConnected && address ? `Connected as ${shortAddress(address)}` : 'Not connected'}</p>
          <p className="mt-2 text-xs text-slate-500">Wallet connection is required before preparing a watched contract update.</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 lg:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Registry status</p>
          <p className="mt-2 text-sm text-slate-200" role={registryError ? 'alert' : undefined} aria-live="polite">{registryLoading ? 'Loading registry…' : registryError ?? statusMessage(registryResponse)}</p>

          {registryResponse?.status === 'setup_needed' && (
            <ul className="mt-3 space-y-2 text-sm text-amber-200">
              {registryResponse.issues.map((issue) => <li key={issue.code}>• {issue.message}</li>)}
            </ul>
          )}

          {registryResponse?.status === 'ready' && (
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className="text-slate-500">Address</dt><dd className="font-mono text-slate-100">{shortAddress(registryResponse.registry.address)}</dd></div>
              <div><dt className="text-slate-500">Owner</dt><dd className="font-mono text-slate-100">{shortAddress(registryResponse.registry.owner)}</dd></div>
              <div><dt className="text-slate-500">Project</dt><dd className="text-slate-100">{registryResponse.registry.projectName || 'Not set'}</dd></div>
              <div><dt className="text-slate-500">Dashboard URL</dt><dd className="break-all text-slate-100">{registryResponse.registry.dashboardUrl || 'Not set'}</dd></div>
            </dl>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
          <h3 className="text-sm font-bold text-white">Deploy registry</h3>
          <p className="mt-3 text-sm text-slate-300">Registry deployment is intentionally unavailable from the public browser client.</p>
          <p className="mt-3 text-sm text-slate-400">Run the deployment server-side or from the CLI with <code className="rounded bg-slate-950 px-1.5 py-0.5 font-mono text-xs text-cyan-100">GENLAYER_DEPLOY_SECRET</code> configured, then refresh the registry status here.</p>
        </div>

        <form className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4" onSubmit={(event) => void handleAddWatchedContract(event)}>
          <h3 className="text-sm font-bold text-white">Watched contract</h3>
          <label className="mt-3 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-500" htmlFor="watched-address">Contract address</label>
          <input id="watched-address" className={inputClassName} value={watchedAddress} onChange={(event) => setWatchedAddress(event.target.value)} placeholder="0x…" disabled={watchedAddressLoading} />
          <button className={`${buttonClassName} mt-3 w-full`} type="submit" disabled={watchedAddressLoading || registryResponse?.status !== 'ready'}>{watchedAddressLoading ? 'Submitting…' : 'Add watched contract'}</button>
          {watchedAddressError && <p className="mt-3 text-sm text-rose-300" role="alert" aria-live="assertive">{watchedAddressError}</p>}
          {watchedAddressMessage && <p className="mt-3 text-sm text-emerald-300" role="status" aria-live="polite">{watchedAddressMessage}</p>}
        </form>

        <form className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4" onSubmit={(event) => void handleTrackTxHash(event)}>
          <h3 className="text-sm font-bold text-white">Index execution</h3>
          <label className="mt-3 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-500" htmlFor="operator-secret">Operator secret</label>
          <input id="operator-secret" className={inputClassName} value={operatorSecret} onChange={(event) => setOperatorSecret(event.target.value)} placeholder="GENLAYER_INDEX_SECRET" type="password" autoComplete="off" />
          <p className="mt-2 text-xs text-slate-500">Required to send the protected <code className="rounded bg-slate-950 px-1 py-0.5 font-mono text-cyan-100">x-genlayer-index-secret</code> header.</p>
          <label className="mt-3 block text-xs font-semibold uppercase tracking-[0.2em] text-slate-500" htmlFor="tx-hash">Transaction hash</label>
          <input id="tx-hash" className={inputClassName} value={txHash} onChange={(event) => setTxHash(event.target.value)} placeholder="0x…" />
          <button className={`${buttonClassName} mt-3 w-full`} disabled={txLoading} type="submit">{txLoading ? 'Indexing…' : 'Track transaction'}</button>
          {txError && <p className="mt-3 text-sm text-rose-300" role="alert" aria-live="assertive">{txError}</p>}
          {txMessage && <p className="mt-3 text-sm text-emerald-300" role="status" aria-live="polite">{txMessage}</p>}
        </form>
      </div>

      <div className="mt-5 rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
        <h3 className="text-sm font-bold text-white">Watched contracts from registry</h3>
        {watchedContracts.length > 0 ? (
          <ul className="mt-3 grid gap-2 text-sm text-slate-200 sm:grid-cols-2 lg:grid-cols-3">
            {watchedContracts.map((contractAddress) => <li className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 font-mono" key={contractAddress}>{shortAddress(contractAddress)}</li>)}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-slate-500">No watched contracts returned by the registry.</p>
        )}
      </div>
    </section>
  );
}
