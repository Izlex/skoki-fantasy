import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Download, Key, RotateCcw, Save, Shield, Sliders, Star } from 'lucide-react';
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

const toInt = (s: string | undefined): number | null => (s !== undefined && /^-?\d+$/.test(s.trim()) ? parseInt(s, 10) : null);
const smallInput =
  'w-20 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-center text-white focus:outline-none focus:border-blue-500';

export default function Admin() {
  const { users, contests, run, busy } = useLeague();
  const toast = useToast();
  const firstPlayer = users.find((u) => u.role !== 'admin')?.id ?? users[0]?.id ?? '';

  // ---------- A: team total + every jumper's points ----------
  const [teamId, setTeamId] = useState(firstPlayer);
  const team = users.find((u) => u.id === teamId);
  const roster = team ? [...team.mainJumpers, ...(team.reserveJumper ? [team.reserveJumper] : [])] : [];

  // What is stored now
  const baseAll = (n: string) => team?.jumperPoints[n] ?? 0;
  const baseCounted = (n: string) => (team && n in team.countedPoints ? team.countedPoints[n] : baseAll(n));

  // What the admin typed. "W tabeli" is edited directly; the ranking value and the team total
  // follow it automatically (by the same difference) until the admin types over them.
  const [tableDraft, setTableDraft] = useState<Record<string, string>>({});
  const [rankOverride, setRankOverride] = useState<Record<string, string>>({});
  const [totalOverride, setTotalOverride] = useState<string | null>(null);

  const dataKey = JSON.stringify([team?.points, team?.mainJumpers, team?.reserveJumper, team?.jumperPoints, team?.countedPoints]);
  useEffect(() => {
    if (!team) return;
    setTableDraft(Object.fromEntries(roster.map((n) => [n, String(baseCounted(n))])));
    setRankOverride({});
    setTotalOverride(null);
  }, [teamId, dataKey]);

  const deltaOf = (n: string) => {
    const v = toInt(tableDraft[n]);
    return v === null ? 0 : v - baseCounted(n);
  };
  const rankShown = (n: string) => rankOverride[n] ?? String(baseAll(n) + deltaOf(n));
  const totalShown = totalOverride ?? String((team?.points ?? 0) + roster.reduce((sum, n) => sum + deltaOf(n), 0));

  const saveTeam = (e: FormEvent) => {
    e.preventDefault();
    if (!team) return;
    const total = toInt(totalShown);
    if (total === null) return toast.error('Wpisz poprawną liczbę punktów drużyny.');
    const jumperPoints = { ...team.jumperPoints };
    const countedPoints = { ...team.countedPoints };
    for (const n of roster) {
      const counted = toInt(tableDraft[n]);
      const ranking = toInt(rankShown(n));
      if (counted === null || ranking === null) return toast.error(`Nieprawidłowa wartość punktów dla: ${n}`);
      if (counted > ranking) return toast.error(`${n}: punkty w tabeli (${counted}) nie mogą być większe niż w rankingu (${ranking}).`);
      countedPoints[n] = counted;
      jumperPoints[n] = ranking;
    }
    void run(
      () => api.updatePoints(team.id, { points: total, jumperPoints, countedPoints }),
      `Zapisano punkty: ${team.teamName} (suma ${total} pkt).`,
    );
  };

  // ---------- B: credentials ----------
  const [credId, setCredId] = useState(firstPlayer);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const saveCreds = async (e: FormEvent) => {
    e.preventDefault();
    if (!window.confirm('Zmienić login i hasło tego gracza?')) return;
    const ok = await run(() => api.updateCredentials(credId, newUsername.trim(), newPassword), `Zaktualizowano dane logowania (nowy login: ${newUsername.trim()}).`);
    if (ok) {
      setNewUsername('');
      setNewPassword('');
    }
  };

  // ---------- C: reset + backup ----------
  const reset = (keepRosters: boolean) => {
    const msg = keepRosters
      ? 'Wyzerować punkty? Składy zostaną, a konkursy zostaną w historii jako anulowane.'
      : 'PEŁNY RESET: punkty ORAZ składy wszystkich drużyn zostaną wyczyszczone (konkursy zostaną w historii jako anulowane). Kontynuować?';
    if (!window.confirm(msg)) return;
    void run(() => api.reset(keepRosters), 'Liga została zresetowana.');
  };

  const backup = async () => {
    try {
      const data = await api.exportAll(); // everything from the database: teams, all contests with snapshots, correction log
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `skoki-fantasy-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Kopia zapasowa pobrana.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Nie udało się pobrać kopii zapasowej.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="lg:col-span-2">
        <Section title="Tabela Ligi – korekta punktów drużyny i zawodników" icon={<Sliders className="w-5 h-5 text-yellow-400" />}>
          <p className="text-xs text-slate-400 leading-relaxed">
            <strong className="text-green-400">W tabeli</strong> – punkty zawodnika, które liczyły się do wyniku drużyny.{' '}
            <strong className="text-slate-200">W rankingu</strong> – wszystkie jego punkty, także z konkursów, w których wypadł z TOP 5 drużyny (różnica
            to <span className="text-red-400">poza TOP 5</span>). Zmiana „W tabeli” przesuwa o tę samą wartość ranking i sumę drużyny – możesz to jeszcze
            poprawić ręcznie przed zapisem.
          </p>
          <form onSubmit={saveTeam} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={label}>Drużyna</label>
                <TeamSelect users={users} value={teamId} onChange={setTeamId} />
              </div>
              <div>
                <label className={label}>Suma drużyny w Tabeli Ligi</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={totalShown}
                  aria-label="Punkty drużyny w tabeli"
                  onChange={(e) => setTotalOverride(e.target.value)}
                  className={input}
                />
              </div>
            </div>

            {roster.length === 0 ? (
              <p className="text-xs text-slate-500 italic">Ta drużyna nie ma jeszcze składu.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 uppercase">
                      <th className="py-1 pr-3 font-semibold">Zawodnik</th>
                      <th className="py-1 px-2 font-semibold text-center">W tabeli</th>
                      <th className="py-1 px-2 font-semibold text-center">W rankingu</th>
                      <th className="py-1 pl-2 font-semibold text-right">Poza TOP 5</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roster.map((n) => {
                      const outside = (toInt(rankShown(n)) ?? 0) - (toInt(tableDraft[n]) ?? 0);
                      return (
                        <tr key={n} className="border-t border-slate-800/70">
                          <td className="py-1.5 pr-3 text-slate-300">
                            {n === team?.reserveJumper && <Star className="inline w-3 h-3 text-yellow-400 fill-yellow-400 mr-1" />}
                            {n}
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={tableDraft[n] ?? ''}
                              aria-label={`W tabeli: ${n}`}
                              onChange={(e) => setTableDraft((cur) => ({ ...cur, [n]: e.target.value }))}
                              className={smallInput}
                            />
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={rankShown(n)}
                              aria-label={`W rankingu: ${n}`}
                              onChange={(e) => setRankOverride((cur) => ({ ...cur, [n]: e.target.value }))}
                              className={smallInput}
                            />
                          </td>
                          <td className={`py-1.5 pl-2 text-right font-semibold ${outside > 0 ? 'text-red-400' : outside < 0 ? 'text-orange-400' : 'text-slate-600'}`}>
                            {outside === 0 ? '—' : outside > 0 ? `+${outside}` : 'błąd'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <button type="submit" disabled={busy || !team} className={`${btnPrimary} flex items-center gap-2`}>
              <Save className="w-4 h-4" /> Zapisz punkty
            </button>
          </form>
        </Section>
      </div>

      <Section title="Zmiana loginu i hasła gracza" icon={<Key className="w-5 h-5 text-blue-400" />}>
        <form onSubmit={(e) => void saveCreds(e)} className="space-y-3">
          <div><label className={label}>Gracz</label><TeamSelect users={users} value={credId} onChange={setCredId} /></div>
          <div><label className={label}>Nowy login</label><input type="text" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} required maxLength={40} className={input} /></div>
          <div><label className={label}>Nowe hasło</label><input type="text" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required maxLength={80} className={input} /></div>
          <button type="submit" disabled={busy} className={btnPrimary}>Zmień dane logowania</button>
        </form>
      </Section>

      <Section title="Kopia zapasowa i reset" icon={<Shield className="w-5 h-5 text-red-400" />}>
        <p className="text-xs text-slate-500">Przed resetem pobierz kopię zapasową (składy, punkty, cała historia konkursów ze zdjęciami tabeli i historia korekt w pliku JSON, bez haseł).</p>
        <button onClick={() => void backup()} className={btnGhost}><Download className="w-4 h-4" /> Pobierz kopię zapasową</button>
        <div className="pt-3 border-t border-slate-800 space-y-2">
          <button onClick={() => reset(true)} disabled={busy} className={`${btnDanger} w-full flex items-center justify-center gap-2`}>
            <RotateCcw className="w-4 h-4" /> Wyzeruj punkty (zostaw składy i historię)
          </button>
          <button onClick={() => reset(false)} disabled={busy} className={`${btnDanger} w-full flex items-center justify-center gap-2`}>
            <RotateCcw className="w-4 h-4" /> Pełny reset (punkty i składy)
          </button>
        </div>
      </Section>
    </div>
  );
}
