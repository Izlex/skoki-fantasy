import { useMemo, useState } from 'react';
import { Award, ChevronDown, ChevronUp, Copy, Star } from 'lucide-react';
import type { User } from '../../shared/types';
import { flagFor } from '../../shared/jumpers';
import { useLeague } from '../league';
import { useToast } from '../toast';
import { btnGhost, card, rankBadge, ranks } from '../ui';

/**
 * Points that counted for the team (green). Points from results that were dropped
 * (jumper was outside the team's best 5 of 6) are shown in red – they only count
 * in the individual ranking and are listed in the contest history.
 */
function JumperPoints({ user, name }: { user: User; name: string }) {
  const all = user.jumperPoints[name] || 0;
  const counted = name in user.countedPoints ? user.countedPoints[name] : all;
  const dropped = Math.max(0, all - counted);
  return (
    <span className="font-bold text-green-400 text-right">
      {counted} pkt
      {dropped > 0 && (
        <span
          className="ml-2 font-semibold text-red-400"
          title="Punkty z konkursów, w których ten wynik nie liczył się do TOP 5 drużyny. Są tylko w rankingu zawodników i w historii."
        >
          +{dropped} poza TOP 5
        </span>
      )}
    </span>
  );
}

export default function Standings({ me }: { me: User }) {
  const { users, contests } = useLeague();
  const toast = useToast();
  const [open, setOpen] = useState<string | null>(null);

  const sorted = useMemo(
    () => [...users].sort((a, b) => b.points - a.points || a.teamName.localeCompare(b.teamName)),
    [users],
  );
  const places = ranks(sorted.map((u) => u.points));
  const last = contests[0];

  const copyTable = async () => {
    const lines = [
      '🏆 Skoki Fantasy PŚ – Tabela Ligi',
      ...(last ? [`Po konkursie: ${last.name}`] : []),
      '',
      ...sorted.map((u, i) => `${places[i]}. ${u.teamName} (${u.username}) – ${u.points} pkt`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      toast.success('Tabela skopiowana – możesz wkleić ją np. na grupę.');
    } catch {
      toast.error('Nie udało się skopiować tabeli.');
    }
  };

  return (
    <div className={`${card} space-y-4`}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-lg font-bold text-slate-200 flex items-center gap-2">
          <Award className="w-5 h-5 text-yellow-400" /> Tabela Ligi
        </h2>
        <button onClick={() => void copyTable()} className={btnGhost}>
          <Copy className="w-4 h-4" /> Kopiuj tabelę
        </button>
      </div>
      {last && (
        <p className="text-xs text-slate-500">
          Ostatni konkurs: <span className="text-slate-300">{last.name}</span> ({last.date})
        </p>
      )}

      <div className="space-y-3">
        {sorted.map((user, index) => {
          const isOpen = open === user.id;
          const gained = last?.teams[user.id]?.teamPoints;
          return (
            <div
              key={user.id}
              className={`border bg-slate-950/70 rounded-xl overflow-hidden transition ${user.id === me.id ? 'border-blue-500/40' : 'border-slate-800'}`}
            >
              <button
                onClick={() => setOpen(isOpen ? null : user.id)}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-900/50 transition"
              >
                <div className="flex items-center gap-4">
                  <span className={`w-7 h-7 flex items-center justify-center font-bold text-xs rounded-lg ${rankBadge(places[index])}`}>
                    {places[index]}
                  </span>
                  <div>
                    <h3 className="font-bold text-sm text-white">{user.teamName}</h3>
                    <p className="text-xs text-slate-500">Gracz: {user.username}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  {gained !== undefined && gained > 0 && (
                    <span className="text-xs font-semibold text-emerald-400">+{gained}</span>
                  )}
                  <span className="text-base font-extrabold text-blue-400">{user.points} pkt</span>
                  {isOpen ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
                </div>
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-3 bg-slate-900/30 border-t border-slate-800/80 space-y-3">
                  <h4 className="text-xs font-semibold text-slate-400 uppercase">
                    Skład i punkty zawodników liczone do drużyny (na czerwono: punkty poza TOP 5 – tylko w rankingu)
                  </h4>
                  {user.mainJumpers.length === 0 && !user.reserveJumper ? (
                    <p className="text-xs text-slate-500 italic">Brak wybranych skoczków.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {user.mainJumpers.map((name, i) => (
                        <div key={name} className="p-2.5 bg-slate-950 border border-slate-800 rounded-lg flex items-center justify-between text-xs">
                          <span className="text-slate-300">
                            {i + 1}. {flagFor(name)} {name}
                          </span>
                          <JumperPoints user={user} name={name} />
                        </div>
                      ))}
                      {user.reserveJumper && (
                        <div className="p-2.5 bg-yellow-950/20 border border-yellow-500/30 rounded-lg flex items-center justify-between text-xs">
                          <span className="text-yellow-200 flex items-center gap-1">
                            <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" /> {flagFor(user.reserveJumper)} {user.reserveJumper} (Rezerwa)
                          </span>
                          <JumperPoints user={user} name={user.reserveJumper} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {sorted.length === 0 && <p className="text-sm text-slate-500 italic">Brak graczy.</p>}
      </div>
    </div>
  );
}
