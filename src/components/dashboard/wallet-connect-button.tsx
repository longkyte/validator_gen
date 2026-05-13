'use client';

import { useAccount, useConnect, useDisconnect } from 'wagmi';
import { shortAddress } from '@/lib/format';

const buttonClassName = 'rounded-full border border-cyan-300/40 bg-cyan-300/10 px-5 py-2.5 text-sm font-semibold text-cyan-50 shadow-lg shadow-cyan-950/30 transition hover:border-cyan-200/70 hover:bg-cyan-300/20 disabled:cursor-not-allowed disabled:opacity-50';

export function WalletConnectButton() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();

  if (isConnected && address) {
    return (
      <button className={buttonClassName} onClick={() => disconnect()}>
        {shortAddress(address)} · Disconnect
      </button>
    );
  }

  return (
    <button className={buttonClassName} disabled={isPending || connectors.length === 0} onClick={() => connect({ connector: connectors[0] })}>
      {isPending ? 'Connecting…' : 'Connect wallet'}
    </button>
  );
}
