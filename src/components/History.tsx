import { useState } from 'react';
import { ChevronDown, ChevronUp, History as HistoryIcon, Star, Undo2 } from 'lucide-react';
import type { User } from '../../shared/types';
import { api } from '../api';
import { useLeague } from '../league';
import { btnDanger, card } from '../ui';

export default function History({ me }: { me: User }) {
  const { users, contests, run, busy } = useLeague();
  const [open, setOpen] = useState<string | null>(null);
  const nameOf = (id: string, fallback: string) => users.find((u) => u.id === id)?.teamName ?? fallback;

  const undo = (id: string, title: string) => {
    if (!window.confirm(`Cofnąć konkurs „${title}”?\nPunkty zostaną odjęte z Tabeli Ligi i rankingu skoczków.`)) return;
    void run(() => api.deleteContest(id), 'Konkurs cofnięty.');
  };

  return (
    <div className={`${card} space-y-4`}>
      <h2 className="text-lg font-bold text-slate-200 flex items-center gap-2">
        <HistoryIcon className="w-5 h-5 text-blue-400" /> Historia Konkursów
      </h2>

      {contests.length === 0 ? (
        <p className="text-sm text-slate-500 italic">Nie wpisano jeszcze żadnego konkursu.</p>
      ) : (
        <ul className="space-y-3">
          {contests.map((c) => {
            const isOpen = open === c.id;
            const entries = Object.entries(c.teams).sort((a, b) => b[1].teamPoints - a[1].teamPoints);
            return (
              <li key={c.id} className="border border-slate-800 bg-slate-950/70 rounded-xl overflow-hidden">
                <button onClick={() => setOpen(isOpen ? null : c.id)} className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-900/50 transition">
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-white truncate">{c.name}</div>
                    <div className="text-xs text-slate-500">{c.date}</div>
                  </div>
                  <div className="flex items-center gap-3 text-xs shrink-0">
                    <span className="hidden sm:flex gap-3 text-slate-400">
                      {entries.map(([id, t]) => (
                        <span key={id}>
                          {nameOf(id, t.teamName)}: <strong className="text-emerald-400">+{t.teamPoints}</strong>
                        </span>
                      ))}
                    </span>
                    {isOpen ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 pt-3 border-t border-slate-800/80 bg-slate-900/30 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {entries.map(([id, t]) => (
                        <div key={id} className="p-3 bg-slate-950 border border-slate-800 rounded-lg space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="font-semibold text-white">{nameOf(id, t.teamName)}</span>
                            <span className="font-bold text-emerald-400">+{t.teamPoints} pkt</span>
                          </div>
                          <ul className="space-y-1 text-xs">
                            {t.jumpers.map((j) => (
                              <li key={j.name} className="flex justify-between gap-2">
                                <span className={j.counted ? 'text-slate-300' : 'text-slate-500'}>
                                  {j.reserve && <Star className="inline w-3 h-3 text-yellow-400 fill-yellow-400 mr-1" />}
                                  {j.name}
                                </span>
                                <span className={j.position === null ? 'text-slate-600' : j.counted ? 'text-green-400' : 'text-slate-500 line-through'}>
                                  {j.position === null ? '—' : `${j.position}. msc → +${j.points}`}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                    {me.role === 'admin' && (
                      <button onClick={() => undo(c.id, c.name)} disabled={busy} className={`${btnDanger} flex items-center gap-2`}>
                        <Undo2 className="w-4 h-4" /> Cofnij ten konkurs
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
