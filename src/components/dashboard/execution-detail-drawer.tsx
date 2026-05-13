'use client';

import type { ExecutionDetailResponse } from '@/lib/api-client';
import { formatPercent, formatTime, shortAddress } from '@/lib/format';

export function ExecutionDetailDrawer({ detail, onClose }: { detail: ExecutionDetailResponse | null; onClose: () => void }) {
  if (!detail) return null;
  return (
    <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-xl overflow-y-auto border-l border-cyan-300/20 bg-slate-950/95 p-6 shadow-2xl shadow-cyan-950/40 backdrop-blur-xl">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-200/70">Execution analysis</p>
          <h2 className="mt-1 text-2xl font-bold text-white">Consensus detail</h2>
        </div>
        <button className="rounded-full border border-slate-700 px-4 py-2 text-sm text-slate-200 transition hover:border-cyan-300/50" onClick={onClose}>Close</button>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-300">
        <p><span className="text-slate-500">Contract:</span> {detail.execution.contractAddress}</p>
        <p className="mt-2"><span className="text-slate-500">Status:</span> {detail.execution.status}</p>
        <p className="mt-2"><span className="text-slate-500">Started:</span> {formatTime(detail.execution.startedAt)}</p>
        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl border border-emerald-300/20 bg-emerald-300/10 p-3"><p className="text-lg font-bold text-emerald-100">{detail.execution.agreedValidators}</p><p className="text-xs text-emerald-200/70">Agree</p></div>
          <div className="rounded-xl border border-rose-300/20 bg-rose-300/10 p-3"><p className="text-lg font-bold text-rose-100">{detail.execution.dissentedValidators}</p><p className="text-xs text-rose-200/70">Dissent</p></div>
          <div className="rounded-xl border border-slate-500/20 bg-slate-500/10 p-3"><p className="text-lg font-bold text-slate-100">{detail.execution.unknownValidators}</p><p className="text-xs text-slate-400">Unknown</p></div>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800">
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300" style={{ width: `${Math.round(detail.execution.agreementRatio * 100)}%` }} />
        </div>
        <p className="mt-2 text-xs text-slate-400">Agreement {formatPercent(detail.execution.agreementRatio)}</p>
      </div>

      <h3 className="mt-8 mb-3 font-semibold text-white">Validator timeline</h3>
      {detail.votes.length === 0 ? (
        <p className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-400">Validator-level vote detail unavailable for this execution.</p>
      ) : (
        <div className="space-y-3">
          {detail.votes.map((vote) => (
            <div key={vote.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-sm">
              <div className="flex justify-between gap-3"><span className="font-semibold text-white">{shortAddress(vote.validatorAddress)}</span><span className={vote.vote === 'dissent' ? 'text-rose-200' : vote.vote === 'agree' ? 'text-emerald-200' : 'text-slate-300'}>{vote.vote}</span></div>
              <div className="mt-1 text-slate-500">{formatTime(vote.timestamp)}{vote.reason ? ` · ${vote.reason}` : ''}</div>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
