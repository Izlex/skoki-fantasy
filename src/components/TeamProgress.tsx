import { useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { teamProgress } from '../../shared/progress';
import { useLeague } from '../league';
import { card } from '../ui';

const COLORS = ['#60a5fa', '#34d399', '#fbbf24', '#f472b6', '#a78bfa', '#fb923c', '#2dd4bf', '#f87171'];
type Mode = 'points' | 'rank';

const W = 640;
const H = 320;

/** 1, 2, 5 × 10^k so the gridlines land on round numbers */
function niceStep(raw: number): number {
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1))));
  const f = raw / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * pow;
}

/** '2026-11-28' -> '28.11' */
const shortDate = (iso: string | null) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}` : iso ?? '');

export default function TeamProgress() {
  const { users, contests } = useLeague();
  const [mode, setMode] = useState<Mode>('points');
  const data = useMemo(() => teamProgress(contests, users), [contests, users]);
  const hasCancelled = contests.some((c) => c.status === 'voided');

  if (!data) {
    return (
      <div className={`${card} space-y-3`}>
        <h2 className="text-lg font-bold text-slate-200 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-blue-400" /> Progres drużynowy
        </h2>
        <p className="text-sm text-slate-400">
          Wykres pojawi się po zapisaniu najbliższego konkursu. Od teraz po każdym konkursie zapisujemy stan tabeli, dlatego wcześniejsze
          konkursy nie są na wykresie – ich wyników nie zgadujemy.
        </p>
      </div>
    );
  }

  const n = data.points.length;
  const rotate = n > 8;
  const M = { left: 48, right: 20, top: 16, bottom: rotate ? 62 : 40 };
  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;
  const x = (i: number) => M.left + (n === 1 ? plotW / 2 : (i * plotW) / (n - 1));

  // ---- vertical scale depends on the view
  const teamCount = data.series.length;
  let y: (v: number) => number;
  let ticks: number[];
  if (mode === 'points') {
    const vals = data.series.flatMap((s) => s.totals).filter((v): v is number => v !== null);
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const span = Math.max(hi - lo, 10);
    const step = niceStep(span / 4);
    const yMin = Math.max(0, Math.floor((lo - span * 0.1) / step) * step);
    let yMax = Math.ceil((hi + span * 0.1) / step) * step;
    if (yMax <= yMin) yMax = yMin + step;
    y = (v) => M.top + (1 - (v - yMin) / (yMax - yMin)) * plotH;
    ticks = [];
    for (let t = yMin; t <= yMax; t += step) ticks.push(t);
  } else {
    // place 1 at the top; every place gets an equal band
    y = (r) => M.top + ((r - 0.5) / teamCount) * plotH;
    ticks = Array.from({ length: teamCount }, (_, i) => i + 1);
  }

  const values = (s: (typeof data.series)[number]) => (mode === 'points' ? s.totals : s.ranks);
  const path = (vals: (number | null)[]) => {
    let d = '';
    let pen = false; // a gap (missing value) starts a new segment instead of drawing a made-up line
    vals.forEach((v, i) => {
      if (v === null) {
        pen = false;
        return;
      }
      d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)} `;
      pen = true;
    });
    return d.trim();
  };

  const legend = data.series
    .map((s, i) => {
      const vals = values(s);
      return { s, color: COLORS[i % COLORS.length], last: vals[vals.length - 1] };
    })
    .sort((a, b) => (mode === 'points' ? (b.last ?? -1) - (a.last ?? -1) : (a.last ?? 99) - (b.last ?? 99)));

  const modeBtn = (m: Mode, text: string) => (
    <button
      onClick={() => setMode(m)}
      aria-pressed={mode === m}
      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition ${mode === m ? 'bg-blue-600/20 border-blue-500/50 text-blue-300' : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'}`}
    >
      {text}
    </button>
  );

  return (
    <div className={`${card} space-y-4`}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-lg font-bold text-slate-200 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-blue-400" /> Progres drużynowy
        </h2>
        <div className="flex gap-2">
          {modeBtn('points', 'Punkty')}
          {modeBtn('rank', 'Miejsce')}
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Wykres progresu drużyn po kolejnych konkursach">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} stroke="#1e293b" strokeWidth="1" />
            <text x={M.left - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#64748b">
              {t}
            </text>
          </g>
        ))}

        {/* dates under the chart */}
        {data.points.map((p, i) => (
          <text
            key={i}
            data-testid="x-label"
            x={x(i)}
            y={H - M.bottom + 18}
            textAnchor={rotate ? 'end' : 'middle'}
            fontSize="11"
            fill="#94a3b8"
            transform={rotate ? `rotate(-45 ${x(i)} ${H - M.bottom + 18})` : undefined}
          >
            {i === 0 ? 'Start' : shortDate(p.date)}
          </text>
        ))}

        {data.series.map((s, si) => {
          const color = COLORS[si % COLORS.length];
          const vals = values(s);
          return (
            <g key={s.userId} data-team={s.teamName}>
              <path d={path(vals)} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {vals.map((v, i) =>
                v === null ? null : (
                  <circle key={i} cx={x(i)} cy={y(v)} r="4" fill={color}>
                    <title>
                      {`${s.teamName} – ${data.points[i].contestName ?? 'Start'}${data.points[i].date ? ` (${data.points[i].date})` : ''}: ${mode === 'points' ? `${v} pkt` : `miejsce ${v}`}`}
                    </title>
                  </circle>
                ),
              )}
            </g>
          );
        })}
      </svg>

      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
        {legend.map(({ s, color, last }) => (
          <li key={s.userId} className="flex items-center gap-2 text-slate-300">
            <span className="w-3 h-3 rounded-sm" style={{ background: color }} />
            {s.teamName}{' '}
            <strong className="text-slate-100">{last === null ? '—' : mode === 'points' ? `${last} pkt` : `${last}. miejsce`}</strong>
          </li>
        ))}
      </ul>

      <div className="text-[11px] text-slate-500 leading-relaxed space-y-1">
        <p>
          {data.points
            .slice(1)
            .map((p) => `${shortDate(p.date)} – ${p.contestName}`)
            .join(' · ')}
        </p>
        <p>
          „Start” to stan tabeli tuż przed pierwszym konkursem objętym wykresem. Wykres pokazuje wartości zapisane w chwili każdego konkursu
          {hasCancelled ? '; anulowane konkursy są pominięte' : ''}. Ręczne korekty punktów nie zmieniają przeszłości na wykresie.
        </p>
      </div>
    </div>
  );
}
