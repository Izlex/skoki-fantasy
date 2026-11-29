import { useEffect, useMemo, useState } from 'react';
import { Send, Star } from 'lucide-react';
import type { Positions } from '../../shared/types';
import { flagFor } from '../../shared/jumpers';
import { parsePosition, scoreTeam } from '../../shared/scoring';
import { api } from '../api';
import { useLeague } from '../league';
import { useToast } from '../toast';
import { btnSuccess, card, input, label } from '../ui';

// local date (toISOString would use UTC and be off by a day just after midnight)
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Unique id of ONE entry. The server ignores a second request with the same id. */
const newRequestId = () => {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
};

// ---- draft of an unfinished entry, kept in this browser so a refresh / tab switch loses nothing
const DRAFT_KEY = 'skoki-contest-draft';
interface Draft {
  name: string;
  date: string;
  raw: Record<string, string>;
  requestId: string;
}
function loadDraft(): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
    if (d && typeof d === 'object' && d.raw && typeof d.raw === 'object' && typeof d.requestId === 'string') return d as Draft;
  } catch {
    /* ignore */
  }
  return null;
}
function saveDraft(draft: Draft | null) {
  try {
    if (draft) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* private mode etc. */
  }
}

export default function ScoreEntry({ onSaved }: { onSaved: () => void }) {
  const { users, contests, run, busy } = useLeague();
  const toast = useToast();

  const [initial] = useState(() => {
    const d = loadDraft();
    const has = !!d && (d.name.trim() !== '' || Object.values(d.raw).some((v) => v.trim() !== ''));
    return {
      name: has ? d!.name : '',
      date: has ? d!.date || todayIso() : todayIso(),
      raw: has ? d!.raw : ({} as Record<string, string>),
      requestId: d ? d.requestId : newRequestId(),
      restored: has,
    };
  });
  const [name, setName] = useState(initial.name);
  const [date, setDate] = useState(initial.date);
  const [raw, setRaw] = useState<Record<string, string>>(initial.raw);
  const [requestId, setRequestId] = useState(initial.requestId);

  // keep the draft (including its request id) up to date
  useEffect(() => {
    const empty = name.trim() === '' && Object.values(raw).every((v) => v.trim() === '');
    saveDraft(empty ? null : { name, date, raw, requestId });
  }, [name, date, raw, requestId]);

  const activeCount = contests.filter((c) => c.status === 'active').length;
  const defaultName = `Konkurs ${activeCount + 1}`;

  const positions = useMemo(() => {
    const p: Positions = {};
    for (const [jumper, text] of Object.entries(raw)) p[jumper] = parsePosition(text);
    return p;
  }, [raw]);

  const results = useMemo(() => users.map((u) => ({ user: u, result: scoreTeam(u, positions) })), [users, positions]);
  const anyEntered = results.some((r) => r.result.jumpers.some((j) => j.position !== null));

  const clearForm = () => {
    setRaw({});
    setName('');
    setRequestId(newRequestId());
    saveDraft(null);
  };

  const submit = async () => {
    const title = name.trim() || defaultName;
    const summary = results.map((r) => `${r.user.teamName}: +${r.result.teamPoints} pkt`).join('\n');
    if (!window.confirm(`Zapisać wyniki „${title}”?\n\n${summary}`)) return;
    let duplicate = false;
    const ok = await run(async () => {
      const res = await api.addContest(title, date, positions, requestId);
      duplicate = !!res.duplicate;
    });
    if (!ok) return; // the error toast is already shown; the same request id is kept for a safe retry
    if (duplicate) toast.info('Ten konkurs był już zapisany – drugie wysłanie zostało zignorowane (punkty nie zostały dodane drugi raz).');
    else toast.success('Wyniki zapisane! Tabela Ligi i ranking skoczków zaktualizowane.');
    clearForm();
    onSaved();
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
        {initial.restored && (
          <p className="text-xs text-blue-200/90 bg-blue-950/30 border border-blue-500/30 rounded-lg p-2.5">
            Przywrócono niedokończony formularz – zapisuje się automatycznie w tej przeglądarce.
          </p>
        )}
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

      <div className="flex items-center gap-3 flex-wrap">
        <button onClick={() => void submit()} disabled={busy || !anyEntered} className={btnSuccess}>
          {busy ? 'Zapisywanie...' : 'Zatwierdź wyniki'}
        </button>
        {(Object.keys(raw).length > 0 || name !== '') && (
          <button onClick={clearForm} className="text-xs text-slate-400 hover:text-slate-200 underline">
            Wyczyść formularz
          </button>
        )}
      </div>
    </div>
  );
}
