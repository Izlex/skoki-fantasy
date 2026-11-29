import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, History as HistoryIcon, ScrollText, Star, Undo2 } from 'lucide-react';
import type { CorrectionEntry, User } from '../../shared/types';
import { api } from '../api';
import { useLeague } from '../league';
import { btnDanger, card } from '../ui';

function formatTime(iso: string): string {
  const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z'); // SQLite stores UTC
  return isNaN(d.getTime()) ? iso : d.toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' });
}

function describe(c: CorrectionEntry): string {
  const team = c.teamName ?? 'Drużyna';
  switch (c.kind) {
    case 'team_points':
      return `${team}: punkty drużyny w tabeli ${c.oldValue} → ${c.newValue}`;
    case 'jumper_points':
      return `${team}: ${c.jumper} – punkty w rankingu ${c.oldValue} → ${c.newValue}`;
    case 'counted_points':
      return `${team}: ${c.jumper} – punkty w tabeli ${c.oldValue} → ${c.newValue}`;
    case 'roster':
      return `${team}: zmiana składu\n${c.oldValue} →\n${c.newValue}`;
    case 'contest_void':
      return `Konkurs „${c.contestName}” anulowany${c.note ? ` · ${c.note}` : ''}`;
    case 'reset':
      return `Reset ligi · ${c.note ?? ''}`;
    default:
      return c.note ?? c.kind;
  }
}

/** Read-only list of every manual change (what, old value, new value, when). */
function CorrectionLog() {
  const { users, contests } = useLeague();
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<CorrectionEntry[] | null>(null);
  const [error, setError] = useState('');

  // refresh while open, and whenever the league data was reloaded (after a save)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    api
      .corrections()
      .then((r) => !cancelled && (setEntries(r.corrections), setError('')))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : 'Błąd'));
    return () => {
      cancelled = true;
    };
  }, [open, users, contests]);

  return (
    <div className={`${card} space-y-3`}>
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between text-left">
        <h2 className="text-md font-bold text-slate-200 flex items-center gap-2">
          <ScrollText className="w-5 h-5 text-yellow-400" /> Historia korekt
        </h2>
        {open ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
      </button>
      {open && (
        <>
          <p className="text-xs text-slate-500">
            Każda ręczna zmiana punktów, składu oraz anulowanie konkursu – ze starą i nową wartością. Zapisane wyniki konkursów i ich zdjęcia tabeli nie są przez to zmieniane.
          </p>
          {error && <p className="text-xs text-red-300">{error}</p>}
          {entries && entries.length === 0 && <p className="text-xs text-slate-500 italic">Nie dokonano jeszcze żadnych korekt.</p>}
          {entries && entries.length > 0 && (
            <ul className="space-y-2">
              {entries.map((c) => (
                <li key={c.id} className="p-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs">
                  <div className="text-slate-500 mb-0.5">{formatTime(c.createdAt)}</div>
                  <div className="text-slate-200 whitespace-pre-line">{describe(c)}</div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

export default function History({ me }: { me: User }) {
  const { users, contests, run, busy } = useLeague();
  const [open, setOpen] = useState<string | null>(null);
  const nameOf = (id: string, fallback: string) => users.find((u) => u.id === id)?.teamName ?? fallback;

  const cancel = (id: string, title: string) => {
    const reason = window.prompt(
      `Anulować konkurs „${title}”?\nPunkty zostaną odjęte z Tabeli Ligi i rankingu, ale konkurs zostanie w historii jako anulowany.\n\nPowód (opcjonalnie):`,
      '',
    );
    if (reason === null) return; // cancelled the dialog
    void run(() => api.voidContest(id, reason), 'Konkurs anulowany (zostaje w historii).');
  };

  return (
    <div className="space-y-6">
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
              const voided = c.status === 'voided';
              const entries = Object.entries(c.teams).sort((a, b) => b[1].teamPoints - a[1].teamPoints);
              return (
                <li key={c.id} className={`border rounded-xl overflow-hidden ${voided ? 'border-slate-800/60 bg-slate-950/40' : 'border-slate-800 bg-slate-950/70'}`}>
                  <button onClick={() => setOpen(isOpen ? null : c.id)} className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-900/50 transition">
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate flex items-center gap-2">
                        <span className={voided ? 'text-slate-500 line-through' : 'text-white'}>{c.name}</span>
                        {voided && (
                          <span className="shrink-0 px-1.5 py-0.5 rounded bg-red-950/60 border border-red-500/30 text-[10px] font-semibold text-red-300">ANULOWANY</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {c.date}
                        {voided && c.voidReason && ` · powód: ${c.voidReason}`}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs shrink-0">
                      {!voided && (
                        <span className="hidden sm:flex gap-3 text-slate-400">
                          {entries.map(([id, t]) => (
                            <span key={id}>
                              {nameOf(id, t.teamName)}: <strong className="text-emerald-400">+{t.teamPoints}</strong>
                            </span>
                          ))}
                        </span>
                      )}
                      {isOpen ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-3 border-t border-slate-800/80 bg-slate-900/30 space-y-4">
                      {voided && (
                        <p className="text-xs text-red-200/90">
                          Ten konkurs został anulowany{c.voidedAt ? ` (${formatTime(c.voidedAt)})` : ''}. Jego punkty zostały odjęte z tabeli i rankingu,
                          a zapis zachowano wyłącznie jako historię.
                        </p>
                      )}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {entries.map(([id, t]) => (
                          <div key={id} className="p-3 bg-slate-950 border border-slate-800 rounded-lg space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="font-semibold text-white">{nameOf(id, t.teamName)}</span>
                              <span className={`font-bold ${voided ? 'text-slate-500' : 'text-emerald-400'}`}>+{t.teamPoints} pkt</span>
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
                      {me.role === 'admin' && !voided && (
                        <button onClick={() => cancel(c.id, c.name)} disabled={busy} className={`${btnDanger} flex items-center gap-2`}>
                          <Undo2 className="w-4 h-4" /> Anuluj ten konkurs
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
      <CorrectionLog />
    </div>
  );
}
