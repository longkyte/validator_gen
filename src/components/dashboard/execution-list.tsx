import type { Execution } from '@core/types';
import { formatPercent, formatTime, shortAddress } from '@/lib/format';

interface ExecutionListProps {
  executions: Execution[];
  onSelect: (id: string) => void;
}

export function ExecutionList({ executions, onSelect }: ExecutionListProps) {
  return (
    <section className="rounded-[1.5rem] border border-slate-700/60 bg-slate-950/70 p-5 shadow-xl shadow-slate-950/30">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-200/70">Realtime feed</p>
          <h2 className="mt-1 text-xl font-semibold text-white">Live executions</h2>
        </div>
        <span className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-300">5s refresh</span>
      </div>

      {executions.length === 0 ? (
        <p className="rounded-2xl border border-slate-700/60 bg-slate-900/70 p-5 text-sm text-slate-400">Waiting for GenLayer activity from the indexer.</p>
      ) : (
        <div className="space-y-3">
          {executions.map((execution) => (
            <button key={execution.id} className="w-full rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-left transition hover:border-cyan-400/40 hover:bg-slate-900" onClick={() => onSelect(execution.id)}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-white">{shortAddress(execution.contractAddress)}</p>
                  <p className="text-xs text-slate-400">{execution.status} · {formatTime(execution.startedAt)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-cyan-100">{formatPercent(execution.agreementRatio)}</p>
                  <p className="text-xs text-slate-500">agree/dissent/unknown {execution.agreedValidators}/{execution.dissentedValidators}/{execution.unknownValidators}</p>
                </div>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300" style={{ width: `${Math.round(execution.agreementRatio * 100)}%` }} />
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
