import { useMemo, useState } from 'react';
import { Search, Star, Trash2, Users } from 'lucide-react';
import type { User } from '../../shared/types';
import { COUNTRIES, flagFor } from '../../shared/jumpers';
import { MAX_MAIN_JUMPERS } from '../../shared/scoring';
import { api } from '../api';
import { useLeague } from '../league';
import { useToast } from '../toast';
import { card, input } from '../ui';

export default function MyTeam({ me }: { me: User }) {
  const { users, run, busy } = useLeague();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [onlyFree, setOnlyFree] = useState(false);
  const [custom, setCustom] = useState('');

  // jumper name -> the user whose team they are in
  const owners = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of users) {
      u.mainJumpers.forEach((n) => map.set(n, u));
      if (u.reserveJumper) map.set(u.reserveJumper, u);
    }
    return map;
  }, [users]);

  const q = search.trim().toLowerCase();
  const groups = COUNTRIES.map((c) => ({
    ...c,
    jumpers: c.jumpers.filter((j) => j.toLowerCase().includes(q) && (!onlyFree || !owners.has(j))),
  })).filter((c) => c.jumpers.length > 0);

  const save = (main: string[], reserve: string | null, message: string) =>
    run(() => api.updateRoster(me.id, main, reserve), message);

  const add = (rawName: string, asReserve: boolean) => {
    const name = rawName.trim();
    if (!name) return;
    const owner = owners.get(name);
    if (owner) {
      toast.error(
        owner.id === me.id
          ? 'Ten skoczek jest już w Twoim składzie.'
          : `Ten skoczek jest już w drużynie „${owner.teamName}” (${owner.username}). Skoczkowie nie mogą się dublować.`,
      );
      return;
    }
    if (asReserve) {
      if (me.reserveJumper) return toast.error('Masz już rezerwowego!');
      void save(me.mainJumpers, name, `Rezerwowy: ${name}`);
    } else {
      if (me.mainJumpers.length >= MAX_MAIN_JUMPERS) return toast.error(`Maksymalnie ${MAX_MAIN_JUMPERS} skoczków w składzie głównym!`);
      void save([...me.mainJumpers, name], me.reserveJumper, `Dodano: ${name}`);
    }
  };

  const remove = (name: string, isReserve: boolean) => {
    if (!window.confirm(`Usunąć ${name} ze składu?`)) return;
    void save(
      isReserve ? me.mainJumpers : me.mainJumpers.filter((j) => j !== name),
      isReserve ? null : me.reserveJumper,
      `Usunięto: ${name}`,
    );
  };

  const mainFull = me.mainJumpers.length >= MAX_MAIN_JUMPERS;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-1">
        <div className="bg-slate-900/80 border border-blue-500/30 rounded-2xl p-5 shadow-xl space-y-4 lg:sticky lg:top-24">
          <h2 className="text-md font-bold text-blue-400 flex items-center gap-2">
            <Users className="w-5 h-5" /> {me.teamName}
          </h2>

          {me.mainJumpers.length === 0 ? (
            <p className="text-xs text-slate-500 italic">Brak wybranych skoczków.</p>
          ) : (
            <ul className="space-y-2">
              {me.mainJumpers.map((name, i) => (
                <li key={name} className="flex items-center justify-between gap-2 p-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs">
                  <span className="text-slate-200">
                    {i + 1}. {flagFor(name)} {name}
                  </span>
                  <button onClick={() => remove(name, false)} disabled={busy} aria-label={`Usuń ${name}`} className="text-red-400 hover:text-red-300 disabled:opacity-40">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="pt-3 border-t border-slate-800">
            <h3 className="text-xs font-semibold text-yellow-400 uppercase mb-2 flex items-center gap-1">
              <Star className="w-3 h-3 fill-yellow-400" /> Rezerwowy
            </h3>
            {me.reserveJumper ? (
              <div className="flex items-center justify-between gap-2 p-2.5 bg-yellow-950/20 border border-yellow-500/30 rounded-lg text-xs">
                <span className="text-yellow-200">
                  {flagFor(me.reserveJumper)} {me.reserveJumper}
                </span>
                <button onClick={() => remove(me.reserveJumper!, true)} disabled={busy} aria-label="Usuń rezerwowego" className="text-red-400 hover:text-red-300 disabled:opacity-40">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">Brak rezerwowego.</p>
            )}
          </div>

          <p className="text-[11px] text-slate-500">
            Skład główny: {me.mainJumpers.length}/{MAX_MAIN_JUMPERS} · Rezerwa: {me.reserveJumper ? 1 : 0}/1
          </p>
        </div>
      </div>

      <div className="lg:col-span-2 space-y-4">
        <div className={`${card} space-y-4`}>
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Szukaj skoczka..."
                className={`${input} pl-9`}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300 whitespace-nowrap cursor-pointer">
              <input type="checkbox" checked={onlyFree} onChange={(e) => setOnlyFree(e.target.checked)} />
              Tylko wolni
            </label>
          </div>

          <div className="max-h-[60vh] overflow-y-auto pr-1 space-y-4">
            {groups.map((c) => (
              <section key={c.name}>
                <h3 className="text-xs font-semibold text-slate-400 uppercase mb-2">
                  {c.flag} {c.name}
                </h3>
                <ul className="space-y-1.5">
                  {c.jumpers.map((j) => {
                    const owner = owners.get(j);
                    return (
                      <li key={j} className={`flex items-center justify-between gap-2 p-2 rounded-lg border text-xs ${owner ? 'bg-slate-950/40 border-slate-800/60' : 'bg-slate-950 border-slate-800'}`}>
                        <span className={owner ? 'text-slate-500' : 'text-slate-200'}>{j}</span>
                        {owner ? (
                          <span className="text-[11px] text-slate-500">
                            {owner.id === me.id ? 'w Twoim składzie' : `${owner.teamName} (${owner.username})`}
                          </span>
                        ) : (
                          <span className="flex gap-1.5">
                            <button onClick={() => add(j, false)} disabled={busy || mainFull} className="px-2.5 py-1 rounded-md bg-blue-600/80 hover:bg-blue-500 disabled:opacity-30 disabled:cursor-not-allowed font-semibold">
                              + Skład
                            </button>
                            <button onClick={() => add(j, true)} disabled={busy || !!me.reserveJumper} className="px-2.5 py-1 rounded-md bg-yellow-600/70 hover:bg-yellow-500 disabled:opacity-30 disabled:cursor-not-allowed font-semibold">
                              + Rez.
                            </button>
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            {groups.length === 0 && <p className="text-sm text-slate-500 italic">Nikogo nie znaleziono.</p>}
          </div>
        </div>

        <div className={`${card} space-y-3`}>
          <h3 className="text-sm font-bold text-slate-200">Nie ma go na liście?</h3>
          <p className="text-xs text-slate-500">Wpisz nazwisko ręcznie (tak samo, jak będzie wpisywane w wynikach).</p>
          <div className="flex gap-2 flex-wrap">
            <input
              type="text"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              maxLength={60}
              placeholder="Imię i nazwisko"
              className={`${input} flex-1 min-w-[12rem]`}
            />
            <button onClick={() => { add(custom, false); setCustom(''); }} disabled={busy || !custom.trim() || mainFull} className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-xs font-bold">
              + Skład
            </button>
            <button onClick={() => { add(custom, true); setCustom(''); }} disabled={busy || !custom.trim() || !!me.reserveJumper} className="px-3 py-2 rounded-xl bg-yellow-600 hover:bg-yellow-500 disabled:opacity-40 text-xs font-bold">
              + Rez.
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
