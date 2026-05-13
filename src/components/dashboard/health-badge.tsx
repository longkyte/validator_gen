import type { NetworkHealth } from '@core/types';

const classes = {
  green: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
  amber: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  red: 'border-red-500/40 bg-red-500/10 text-red-200',
  unknown: 'border-slate-500/40 bg-slate-500/10 text-slate-200',
};

export function HealthBadge({ health }: { health: NetworkHealth }) {
  return <span className={`rounded-full border px-3 py-1 text-sm uppercase ${classes[health.status]}`}>{health.status}</span>;
}
