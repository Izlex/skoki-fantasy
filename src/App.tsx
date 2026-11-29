import { useState } from 'react';
import {
  Award,
  Edit3,
  FileText,
  History as HistoryIcon,
  LogOut,
  RefreshCw,
  Send,
  Shield,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { User } from '../shared/types';
import { MAX_MAIN_JUMPERS } from '../shared/scoring';
import Admin from './components/Admin';
import History from './components/History';
import JumperRanking from './components/JumperRanking';
import Login from './components/Login';
import MyTeam from './components/MyTeam';
import ScoreEntry from './components/ScoreEntry';
import Standings from './components/Standings';
import TeamProgress from './components/TeamProgress';
import TeamSettings from './components/TeamSettings';
import { useLeague } from './league';

const STORAGE_KEY = 'skoki-user-id';

/** Remembers which player is logged in on this device (browser storage, no server involved). */
function loadSavedUser(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
function saveUser(id: string | null) {
  try {
    if (id) localStorage.setItem(STORAGE_KEY, id);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode etc. – login just won't persist */
  }
}

type TabId = 'dashboard' | 'progress' | 'team' | 'settings' | 'contests' | 'scores' | 'history' | 'admin';

export default function App() {
  const { users, contests, error, loading, reload } = useLeague();
  const [userId, setUserId] = useState<string | null>(loadSavedUser);
  const signIn = (id: string | null) => {
    setUserId(id);
    saveUser(id);
  };
  const [tab, setTab] = useState<TabId>('dashboard');

  // Always derive the logged-in user from the freshest data (no duplicated state to keep in sync)
  const me: User | null = users.find((u) => u.id === userId) ?? null;

  // Saved login but the player list hasn't arrived yet: avoid flashing the login screen
  if (userId && loading && !me) {
    return <div className="min-h-screen flex items-center justify-center text-slate-400 text-sm">Ładowanie…</div>;
  }

  if (!me) {
    return (
      <Login
        onLogin={(u) => {
          signIn(u.id);
          setTab('dashboard');
        }}
      />
    );
  }

  const tabs: { id: TabId; label: string; Icon: LucideIcon; accent: string; show: boolean }[] = [
    { id: 'dashboard', label: `Klasyfikacja Generalna (${users.length} Graczy)`, Icon: Trophy, accent: 'blue', show: true },
    { id: 'progress', label: 'Progres drużynowy', Icon: TrendingUp, accent: 'blue', show: true },
    { id: 'team', label: `Moja Drużyna (${me.mainJumpers.length}/${MAX_MAIN_JUMPERS})`, Icon: Users, accent: 'blue', show: true },
    { id: 'settings', label: 'Ustawienia Drużyny', Icon: Edit3, accent: 'blue', show: true },
    { id: 'contests', label: 'Klasyfikacja Fantasy', Icon: FileText, accent: 'blue', show: true },
    { id: 'scores', label: 'Wpisz Wyniki', Icon: Send, accent: 'emerald', show: true },
    { id: 'history', label: `Historia (${contests.filter((c) => c.status === 'active').length})`, Icon: HistoryIcon, accent: 'blue', show: true },
    { id: 'admin', label: 'Panel Sterowania Admina', Icon: Shield, accent: 'yellow', show: me.role === 'admin' },
  ];
  const accentClasses: Record<string, string> = {
    blue: 'border-blue-500 text-blue-400 bg-blue-500/5',
    emerald: 'border-emerald-500 text-emerald-400 bg-emerald-500/5',
    yellow: 'border-yellow-500 text-yellow-400 bg-yellow-500/5',
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-50 px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 bg-blue-600/20 border border-blue-500/30 rounded-xl shrink-0">
            <Trophy className="w-6 h-6 text-yellow-400" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-indigo-300 bg-clip-text text-transparent">Skoki Fantasy PŚ</h1>
            <p className="text-xs text-slate-400 truncate">
              Drużyna: <strong>{me.teamName}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span className="hidden sm:flex text-xs px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-slate-300 items-center gap-2">
            <UserCheck className="w-4 h-4 text-green-400" /> {me.username} ({me.role === 'admin' ? 'Admin' : 'Gracz'})
          </span>
          <button onClick={() => void reload()} title="Odśwież dane" aria-label="Odśwież dane" className="p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-300 transition">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => {
              signIn(null);
              setTab('dashboard');
            }}
            title="Wyloguj"
            aria-label="Wyloguj"
            className="p-2 bg-red-950/40 hover:bg-red-900/60 border border-red-500/30 rounded-lg text-red-300 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <nav className="bg-slate-900/40 border-b border-slate-800/80 px-4 sm:px-6 flex gap-2 overflow-x-auto">
        {tabs
          .filter((t) => t.show)
          .map(({ id, label, Icon, accent }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              aria-current={tab === id ? 'page' : undefined}
              className={`py-3 px-4 text-sm font-medium border-b-2 flex items-center gap-2 transition whitespace-nowrap ${tab === id ? accentClasses[accent] : 'border-transparent text-slate-400 hover:text-slate-200'}`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
      </nav>

      {error && (
        <div className="bg-red-950/60 border-b border-red-500/30 text-red-200 text-xs px-6 py-2 flex items-center justify-between gap-3">
          <span>⚠ {error} Wyświetlane dane mogą być nieaktualne.</span>
          <button onClick={() => void reload()} className="underline shrink-0">
            Spróbuj ponownie
          </button>
        </div>
      )}

      <main className="flex-1 p-4 sm:p-6 max-w-6xl mx-auto w-full space-y-6">
        {tab === 'dashboard' && <Standings me={me} />}
        {tab === 'progress' && <TeamProgress />}
        {tab === 'team' && <MyTeam me={me} />}
        {tab === 'settings' && <TeamSettings key={me.id} me={me} />}
        {tab === 'contests' && <JumperRanking me={me} />}
        {tab === 'scores' && <ScoreEntry onSaved={() => setTab('history')} />}
        {tab === 'history' && <History me={me} />}
        {tab === 'admin' && me.role === 'admin' && <Admin />}
      </main>

      <footer className="text-center text-[11px] text-slate-600 py-4 flex items-center justify-center gap-1">
        <Award className="w-3 h-3" /> Skoki Fantasy PŚ
      </footer>
    </div>
  );
}
