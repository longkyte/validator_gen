import type { Execution, ValidatorVote } from '@core/types';
import { formatPercent, shortAddress } from '@/lib/format';

interface ConsensusMapProps {
  execution: Execution | null;
  votes: ValidatorVote[];
}

const nodePositions = [
  { left: '50%', top: '12%' },
  { left: '78%', top: '30%' },
  { left: '78%', top: '68%' },
  { left: '50%', top: '86%' },
  { left: '22%', top: '68%' },
  { left: '22%', top: '30%' },
];

export function ConsensusMap({ execution, votes }: ConsensusMapProps) {
  const hasVotes = votes.length > 0;

  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-cyan-400/20 bg-[radial-gradient(circle_at_50%_30%,rgba(14,165,233,0.28),rgba(15,23,42,0.86)_45%,rgba(2,6,23,1)_100%)] p-6 shadow-2xl shadow-cyan-950/40">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(125,211,252,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(125,211,252,0.06)_1px,transparent_1px)] bg-[size:32px_32px]" />
      <div className="relative z-10 mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-cyan-200/80">AI consensus observatory</p>
          <h2 className="mt-2 text-2xl font-bold text-white">Consensus Map</h2>
          <p className="mt-1 text-sm text-slate-300">
            {hasVotes ? 'Validator votes are mapped from indexed GenLayer execution data.' : 'Waiting for validator vote data.'}
          </p>
        </div>
        <div className="rounded-full border border-cyan-300/30 bg-cyan-300/10 px-4 py-2 text-sm text-cyan-100">
          {execution ? `${formatPercent(execution.agreementRatio)} agreement` : 'No execution selected'}
        </div>
      </div>

      <div className="relative z-10 min-h-[360px] rounded-[1.5rem] border border-white/10 bg-slate-950/40">
        {execution ? (
          <>
            <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
              {hasVotes && votes.slice(0, 6).map((vote, index) => {
                const position = nodePositions[index % nodePositions.length];
                return <line key={vote.id} x1="50%" y1="50%" x2={position.left} y2={position.top} stroke={vote.vote === 'dissent' ? '#fb7185' : vote.vote === 'agree' ? '#34d399' : '#64748b'} strokeOpacity="0.65" strokeWidth="2" />;
              })}
            </svg>

            <div className="absolute left-1/2 top-1/2 flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-cyan-200/60 bg-cyan-300/20 text-center shadow-[0_0_60px_rgba(34,211,238,0.35)]">
              <span className="text-xs uppercase tracking-widest text-cyan-100">Execution</span>
              <span className="mt-1 text-sm font-bold text-white">{shortAddress(execution.contractAddress)}</span>
              <span className="text-xs text-cyan-100/80">{execution.status}</span>
            </div>

            {hasVotes ? votes.slice(0, 6).map((vote, index) => {
              const position = nodePositions[index % nodePositions.length];
              return (
                <div key={vote.id} className={`absolute flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border text-center text-[11px] shadow-lg ${voteClassName(vote.vote)}`} style={position}>
                  <span className="font-semibold">{shortAddress(vote.validatorAddress)}</span>
                  <span className="uppercase">{vote.vote}</span>
                </div>
              );
            }) : (
              <div className="absolute inset-x-6 bottom-6 rounded-2xl border border-slate-600/40 bg-slate-950/70 p-4 text-center text-sm text-slate-300">
                Validator-level vote detail is unavailable for this execution. The dashboard will show nodes as soon as GenLayer exposes indexed vote data.
              </div>
            )}
          </>
        ) : (
          <div className="flex min-h-[360px] items-center justify-center p-8 text-center">
            <div>
              <div data-testid="empty-map-orb" className="mx-auto mb-4 h-20 w-20 rounded-full border border-slate-500/50 bg-slate-800/60 shadow-[0_0_40px_rgba(100,116,139,0.25)]" />
              <p className="text-lg font-semibold text-white">Waiting for GenLayer activity</p>
              <p className="mt-2 max-w-md text-sm text-slate-400">Start the indexer with a real GenLayer RPC endpoint to populate executions and validator vote data.</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function voteClassName(vote: ValidatorVote['vote']): string {
  if (vote === 'agree') return 'border-emerald-300/60 bg-emerald-400/20 text-emerald-50 shadow-emerald-900/40';
  if (vote === 'dissent') return 'border-rose-300/60 bg-rose-400/20 text-rose-50 shadow-rose-900/40';
  return 'border-slate-400/60 bg-slate-500/20 text-slate-100 shadow-slate-900/40';
}
