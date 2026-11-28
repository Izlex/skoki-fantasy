import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ContestRecord, User } from '../shared/types';
import { api } from './api';
import { useToast } from './toast';

interface LeagueState {
  users: User[];
  contests: ContestRecord[];
  loading: boolean;
  /** Set when the last refresh failed (e.g. offline). Old data stays visible. */
  error: string | null;
  busy: boolean;
  reload: () => Promise<void>;
  /** Runs a save action, refreshes data, shows a toast. Resolves to true on success. */
  run: (action: () => Promise<unknown>, successText?: string) => Promise<boolean>;
}

const Ctx = createContext<LeagueState | null>(null);

export function LeagueProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [contests, setContests] = useState<ContestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    try {
      const [u, c] = await Promise.all([api.users(), api.contests()]);
      setUsers(u.users);
      setContests(c.contests);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nie udało się pobrać danych.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Load once, then keep fresh: when the tab becomes visible again and once a minute.
  useEffect(() => {
    void reload();
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') void reload();
    };
    document.addEventListener('visibilitychange', refreshIfVisible);
    const timer = window.setInterval(refreshIfVisible, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', refreshIfVisible);
      window.clearInterval(timer);
    };
  }, [reload]);

  const run = useCallback(
    async (action: () => Promise<unknown>, successText?: string) => {
      setBusy(true);
      try {
        await action();
        await reload();
        if (successText) toast.success(successText);
        return true;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Coś poszło nie tak.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [reload, toast],
  );

  const value = useMemo(
    () => ({ users, contests, loading, error, busy, reload, run }),
    [users, contests, loading, error, busy, reload, run],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLeague(): LeagueState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useLeague must be used inside <LeagueProvider>');
  return v;
}
