import { useMemo } from 'react';
import { FileText, Star } from 'lucide-react';
import type { User } from '../../shared/types';
import { flagFor } from '../../shared/jumpers';
import { useLeague } from '../league';
import { card, rankBadge, ranks } from '../ui';

export default function JumperRanking({ me }: { me: User }) {
  const { users } = useLeague();

  const rows = useMemo(() => {
    const all = users.flatMap((u) => [
      ...u.mainJumpers.map((name) => ({ name, reserve: false, owner: u })),
      ...(u.reserveJumper ? [{ name: u.reserveJumper, reserve: true, owner: u }] : []),
    ]);
    return all
      .map((r) => ({ ...r, pts: r.owner.jumperPoints[r.name] || 0 }))
      .sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name));
  }, [users]);

  const places = ranks(rows.map((r) => r.pts));
  const max = Math.max(1, ...rows.map((r) => r.pts));

  return (
    <div className={`${card} space-y-4`}>
      <div>
        <h2 className="text-lg font-bold text-slate-200 flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-400" /> Ranking Użytych Skoczków
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Indywidualny dorobek zawodników z aktualnych składów (niezależny od TOP 5 do Tabeli Ligi).
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-slate-500 italic">Nikt nie wybrał jeszcze skoczków.</p>
      ) : (
        <ol className="space-y-2">
          {rows.map((r, i) => (
            <li
              key={r.name}
              className={`relative overflow-hidden flex items-center gap-3 p-2.5 rounded-lg border text-sm ${r.owner.id === me.id ? 'border-blue-500/40 bg-blue-950/20' : 'border-slate-800 bg-slate-950/70'}`}
            >
              <div className="absolute inset-y-0 left-0 bg-emerald-500/10" style={{ width: `${(r.pts / max) * 100}%` }} />
              <span className={`relative w-7 h-7 shrink-0 flex items-center justify-center font-bold text-xs rounded-lg ${rankBadge(places[i])}`}>
                {places[i]}
              </span>
              <div className="relative flex-1 min-w-0">
                <div className="text-slate-200 truncate flex items-center gap-1">
                  {flagFor(r.name)} {r.name}
                  {r.reserve && <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" aria-label="Rezerwa" />}
                </div>
                <div className="text-xs text-slate-500 truncate">
                  {r.owner.teamName} ({r.owner.username})
                </div>
              </div>
              <span className="relative font-bold text-green-400 shrink-0">{r.pts} pkt</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
