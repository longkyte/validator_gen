import type { ContractConflictScore } from '@core/types';
import { formatPercent, shortAddress } from '@/lib/format';

export function HotContractsPanel({ hotContracts }: { hotContracts: ContractConflictScore[] }) {
  return (
    <section className="rounded-[1.5rem] border border-slate-700/60 bg-slate-950/70 p-5 shadow-xl shadow-slate-950/30">
      <div className="mb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-200/80">Conflict radar</p>
        <h2 className="mt-1 text-xl font-semibold text-white">Hot contracts</h2>
      </div>

      {hotContracts.length === 0 ? (
        <p className="rounded-2xl border border-slate-700/60 bg-slate-900/70 p-5 text-sm text-slate-400">No conflict-heavy contracts in the current 24h window.</p>
      ) : (
        <div className="space-y-3">
          {hotContracts.map((contract) => (
            <div key={contract.contractAddress} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-white">{shortAddress(contract.contractAddress)}</p>
                  <p className="text-xs text-slate-400">{contract.executionCount} executions · {formatPercent(contract.avgDissentRatio)} avg dissent · {contract.challengeCount} challenges</p>
                </div>
                <span className="rounded-full border border-amber-300/30 bg-amber-300/10 px-3 py-1 text-sm font-semibold text-amber-100">{contract.score}</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-400" style={{ width: `${Math.min(Math.round(contract.score), 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
