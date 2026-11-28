// Shared Tailwind class strings so the look stays consistent.
export const card = 'bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl';
export const input =
  'w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500';
export const label = 'block text-xs font-medium text-slate-300 mb-1';
export const btnPrimary =
  'py-2.5 px-5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-bold rounded-xl transition shadow-lg shadow-blue-600/20';
export const btnSuccess =
  'py-2.5 px-5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-bold rounded-xl transition shadow-lg shadow-emerald-600/20';
export const btnDanger =
  'py-2.5 px-5 bg-red-950/40 hover:bg-red-900/60 disabled:opacity-50 disabled:cursor-not-allowed border border-red-500/30 text-red-300 text-xs font-bold rounded-xl transition';
export const btnGhost =
  'py-2 px-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed border border-slate-700 text-slate-200 text-xs font-medium rounded-lg transition flex items-center gap-2';

export const rankBadge = (rank: number) =>
  rank === 1
    ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/40'
    : rank === 2
      ? 'bg-slate-300/20 text-slate-300 border border-slate-400/40'
      : rank === 3
        ? 'bg-amber-700/20 text-amber-500 border border-amber-600/40'
        : 'bg-slate-800 text-slate-400';

/** Competition ranking: equal points share a place (1, 2, 2, 4 ...). */
export function ranks(values: number[]): number[] {
  return values.map((v) => values.indexOf(v) + 1);
}
