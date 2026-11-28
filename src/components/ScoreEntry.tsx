import { useMemo, useState } from 'react';
import { Send, Star } from 'lucide-react';
import type { Positions } from '../../shared/types';
import { flagFor } from '../../shared/jumpers';
import { parsePosition, scoreTeam } from '../../shared/scoring';
import { api } from '../api';
import { useLeague } from '../league';
import { btnSuccess, card, input, label } from '../ui';

// local date (toISOString would use UTC and be off by a day just after midnight)
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function ScoreEntry({ onSaved }: { onSaved: () => void }) {
  const { users, contests, run, busy } = useLeague();
  const [name, setName] = useState('');
  const [date, setDate] = useState(todayIso);
  const [raw, setRaw] = useState<Record<string, string>>({});

  const defaultName = `Konkurs ${contests.length + 1}`;

  const positions = useMemo(() => {
    const p: Positions = {};
    for (const [jumper, text] of Object.entries(raw)) p[jumper] = parsePosition(text);
    return p;
  }, [raw]);

  const results = useMemo(() => users.map((u) => ({ user: u, result: scoreTeam(u, positions) })), [users, positions]);
  const anyEntered = results.some((r) => r.result.jumpers.some((j) => j.position !== null));

  const submit = async () => {
    const summary = results.map((r) => `${r.user.teamName}: +${r.result.teamPoints} pkt`).join('\n');
    if (!window.confirm(`Zapisać wyniki „${name.trim() || defaultName}”?\n\n${summary}`)) return;
    const ok = await run(
      () => api.addContest(name.trim() || defaultName, date, positions),
      'Wyniki zapisane! Tabela Ligi i ranking skoczków zaktualizowane.',
    );
    if (ok) {
      setRaw({});
      setName('');
      onSaved();
    }
  };

  return (
    <div className="space-y-6">
      <div className={`${card} space-y-4`}>
        <h2 className="text-lg font-bold text-slate-200 flex items-center gap-2">
          <Send className="w-5 h-5 text-emerald-400" /> Wpisz Wyniki Konkursu
        </h2>
        <p className="text-xs text-slate-400">
          Wpisz miejsce każdego skoczka (puste = nie punktował / DNS / DQ). Przy remisie wpisz to samo miejsce.
          Do Tabeli Ligi liczy się <strong>TOP 5 z 6</strong> wyników drużyny, a każdy zawodnik dostaje swoje punkty do rankingu.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className={label}>Nazwa konkursu</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={defaultName} maxLength={80} className={input} />
          </div>
          <div>
            <label className={label}>Data</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {results.map(({ user, result }) => (
          <div key={user.id} className={`${card} !p-4 space-y-3`}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-white">{user.teamName}</h3>
                <p className="text-xs text-slate-500">{user.username}</p>
              </div>
              <span className="text-sm font-extrabold text-emerald-400">+{result.teamPoints} pkt</span>
            </div>

            {result.jumpers.length === 0 ? (
              <p className="text-xs text-slate-500 italic">Ta drużyna nie ma jeszcze składu.</p>
            ) : (
              <ul className="space-y-1.5">
                {result.jumpers.map((j) => {
                  const text = raw[j.name] ?? '';
                  const invalid = text.trim() !== '' && j.position === null;
                  return (
                    <li key={j.name} className="flex items-center gap-2 text-xs">
                      <span className={`flex-1 truncate ${j.reserve ? 'text-yellow-200' : 'text-slate-300'}`}>
                        {j.reserve && <Star className="inline w-3 h-3 text-yellow-400 fill-yellow-400 mr-1" />}
                        {flagFor(j.name)} {j.name}
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={text}
                        onChange={(e) => setRaw((cur) => ({ ...cur, [j.name]: e.target.value }))}
                        placeholder="msc."
                        aria-label={`Miejsce: ${j.name}`}
                        className={`w-16 bg-slate-950 border rounded-lg px-2 py-1.5 text-center text-white focus:outline-none ${invalid ? 'border-red-500' : 'border-slate-800 focus:border-emerald-500'}`}
                      />
                      <span
                        className={`w-20 text-right font-semibold ${j.position === null ? 'text-slate-600' : j.counted ? 'text-green-400' : 'text-slate-500 line-through'}`}
                        title={j.position !== null && !j.counted ? 'Nie wlicza się do TOP 5' : undefined}
                      >
                        {j.position === null ? '—' : `+${j.points}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <button onClick={() => void submit()} disabled={busy || !anyEntered} className={btnSuccess}>
          {busy ? 'Zapisywanie...' : 'Zatwierdź wyniki'}
        </button>
        {Object.keys(raw).length > 0 && (
          <button onClick={() => setRaw({})} className="text-xs text-slate-400 hover:text-slate-200 underline">
            Wyczyść formularz
          </button>
        )}
      </div>
    </div>
  );
}
