import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Download, Key, RotateCcw, Save, Shield, Sliders } from 'lucide-react';
import type { User } from '../../shared/types';
import { api } from '../api';
import { useLeague } from '../league';
import { useToast } from '../toast';
import { btnDanger, btnGhost, btnPrimary, card, input, label } from '../ui';

const Section = ({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) => (
  <section className={`${card} space-y-4`}>
    <h3 className="text-md font-bold text-slate-200 flex items-center gap-2">
      {icon} {title}
    </h3>
    {children}
  </section>
);

function TeamSelect({ users, value, onChange }: { users: User[]; value: string; onChange: (id: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={input}>
      {users.map((u) => (
        <option key={u.id} value={u.id}>
          {u.teamName} ({u.username})
        </option>
      ))}
    </select>
  );
}

export default function Admin() {
  const { users, contests, run, busy } = useLeague();
  const toast = useToast();
  const firstPlayer = users.find((u) => u.role !== 'admin')?.id ?? users[0]?.id ?? '';

  // --- A: league table points ---
  const [tableTeamId, setTableTeamId] = useState(firstPlayer);
  const tableTeam = users.find((u) => u.id === tableTeamId);
  const [tableDraft, setTableDraft] = useState('0');
  useEffect(() => setTableDraft(String(tableTeam?.points ?? 0)), [tableTeamId, tableTeam?.points]);

  // --- B: jumper ranking points ---
  const [rankTeamId, setRankTeamId] = useState(firstPlayer);
  const rankTeam = users.find((u) => u.id === rankTeamId);
  const [rankDraft, setRankDraft] = useState<Record<string, string>>({});
  const rankKey = JSON.stringify([rankTeam?.mainJumpers, rankTeam?.reserveJumper, rankTeam?.jumperPoints]);
  useEffect(() => {
    if (!rankTeam) return;
    const names = [...rankTeam.mainJumpers, ...(rankTeam.reserveJumper ? [rankTeam.reserveJumper] : [])];
    setRankDraft(Object.fromEntries(names.map((n) => [n, String(rankTeam.jumperPoints[n] ?? 0)])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rankTeamId, rankKey]);

  // --- C: credentials ---
  const [credId, setCredId] = useState(firstPlayer);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const saveTable = (e: FormEvent) => {
    e.preventDefault();
    if (!tableTeam) return;
    if (!/^-?\d+$/.test(tableDraft.trim())) return toast.error('Wpisz poprawną liczbę punktów.');
    void run(() => api.updatePoints(tableTeam.id, { points: parseInt(tableDraft, 10) }), `Tabela Ligi: ${tableTeam.teamName} → ${tableDraft} pkt.`);
  };

  const saveRanking = (e: FormEvent) => {
    e.preventDefault();
    if (!rankTeam) return;
    const merged = { ...rankTeam.jumperPoints };
    for (const [name, text] of Object.entries(rankDraft)) {
      if (!/^-?\d+$/.test(text.trim())) return toast.error(`Nieprawidłowa wartość punktów dla: ${name}`);
      merged[name] = parseInt(text, 10);
    }
    void run(() => api.updatePoints(rankTeam.id, { jumperPoints: merged }), `Ranking skoczków zapisany (${rankTeam.teamName}).`);
  };

  const saveCreds = async (e: FormEvent) => {
    e.preventDefault();
    if (!window.confirm('Zmienić login i hasło tego gracza?')) return;
    const ok = await run(() => api.updateCredentials(credId, newUsername.trim(), newPassword), `Zaktualizowano dane logowania (nowy login: ${newUsername.trim()}).`);
    if (ok) {
      setNewUsername('');
      setNewPassword('');
    }
  };

  const reset = (keepRosters: boolean) => {
    const msg = keepRosters
      ? 'Wyzerować punkty i usunąć historię konkursów? Składy zostaną.'
      : 'PEŁNY RESET: punkty, historia ORAZ składy wszystkich drużyn zostaną wyczyszczone. Kontynuować?';
    if (!window.confirm(msg)) return;
    void run(() => api.reset(keepRosters), 'Liga została zresetowana.');
  };

  const backup = () => {
    const data = { exportedAt: new Date().toISOString(), users, contests };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `skoki-fantasy-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Section title="Tabela Ligi – korekta punktów drużyny" icon={<Sliders className="w-5 h-5 text-yellow-400" />}>
        <p className="text-xs text-slate-500">Zmienia tylko sumę drużyny w Tabeli Ligi. Ranking zawodników zostaje bez zmian.</p>
        <form onSubmit={saveTable} className="space-y-3">
          <div><label className={label}>Drużyna</label><TeamSelect users={users} value={tableTeamId} onChange={setTableTeamId} /></div>
          <div><label className={label}>Punkty w tabeli</label><input type="text" inputMode="numeric" value={tableDraft} onChange={(e) => setTableDraft(e.target.value)} className={input} /></div>
          <button type="submit" disabled={busy || !tableTeam} className={`${btnPrimary} flex items-center gap-2`}><Save className="w-4 h-4" /> Zapisz</button>
        </form>
      </Section>

      <Section title="Ranking zawodników – korekta punktów" icon={<Sliders className="w-5 h-5 text-emerald-400" />}>
        <p className="text-xs text-slate-500">Zmienia tylko indywidualne punkty zawodników. Tabela Ligi zostaje bez zmian.</p>
        <form onSubmit={saveRanking} className="space-y-3">
          <div><label className={label}>Drużyna</label><TeamSelect users={users} value={rankTeamId} onChange={setRankTeamId} /></div>
          {Object.keys(rankDraft).length === 0 ? (
            <p className="text-xs text-slate-500 italic">Ta drużyna nie ma jeszcze składu.</p>
          ) : (
            <ul className="space-y-1.5">
              {Object.entries(rankDraft).map(([name, text]) => (
                <li key={name} className="flex items-center gap-2 text-xs">
                  <span className="flex-1 truncate text-slate-300">{name}</span>
                  <input type="text" inputMode="numeric" value={text} aria-label={`Punkty: ${name}`} onChange={(e) => setRankDraft((cur) => ({ ...cur, [name]: e.target.value }))} className="w-20 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-center text-white focus:outline-none focus:border-blue-500" />
                </li>
              ))}
            </ul>
          )}
          <button type="submit" disabled={busy || !rankTeam} className={`${btnPrimary} flex items-center gap-2`}><Save className="w-4 h-4" /> Zapisz</button>
        </form>
      </Section>

      <Section title="Zmiana loginu i hasła gracza" icon={<Key className="w-5 h-5 text-blue-400" />}>
        <form onSubmit={(e) => void saveCreds(e)} className="space-y-3">
          <div><label className={label}>Gracz</label><TeamSelect users={users} value={credId} onChange={setCredId} /></div>
          <div><label className={label}>Nowy login</label><input type="text" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} required maxLength={40} className={input} /></div>
          <div><label className={label}>Nowe hasło</label><input type="text" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required maxLength={80} className={input} /></div>
          <button type="submit" disabled={busy} className={btnPrimary}>Zmień dane logowania</button>
        </form>
      </Section>

      <Section title="Kopia zapasowa i reset" icon={<Shield className="w-5 h-5 text-red-400" />}>
        <p className="text-xs text-slate-500">Przed resetem pobierz kopię zapasową (składy, punkty i historia konkursów w pliku JSON).</p>
        <button onClick={backup} className={btnGhost}><Download className="w-4 h-4" /> Pobierz kopię zapasową</button>
        <div className="pt-3 border-t border-slate-800 space-y-2">
          <button onClick={() => reset(true)} disabled={busy} className={`${btnDanger} w-full flex items-center justify-center gap-2`}>
            <RotateCcw className="w-4 h-4" /> Wyzeruj punkty i historię (zostaw składy)
          </button>
          <button onClick={() => reset(false)} disabled={busy} className={`${btnDanger} w-full flex items-center justify-center gap-2`}>
            <RotateCcw className="w-4 h-4" /> Pełny reset (punkty, historia i składy)
          </button>
        </div>
      </Section>
    </div>
  );
}
