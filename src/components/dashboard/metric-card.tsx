import type { ReactNode } from 'react';

interface MetricCardProps {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  accent?: 'cyan' | 'emerald' | 'amber' | 'rose' | 'slate';
}

const accents = {
  cyan: 'from-cyan-400/15 to-slate-950 border-cyan-300/20',
  emerald: 'from-emerald-400/15 to-slate-950 border-emerald-300/20',
  amber: 'from-amber-400/15 to-slate-950 border-amber-300/20',
  rose: 'from-rose-400/15 to-slate-950 border-rose-300/20',
  slate: 'from-slate-400/10 to-slate-950 border-slate-500/20',
};

export function MetricCard({ label, value, detail, accent = 'cyan' }: MetricCardProps) {
  return (
    <div className={`rounded-2xl border bg-gradient-to-br p-4 shadow-lg shadow-slate-950/30 ${accents[accent]}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">{label}</p>
      <div className="mt-3 text-2xl font-bold text-white">{value}</div>
      {detail ? <div className="mt-2 text-xs text-slate-400">{detail}</div> : null}
    </div>
  );
}
