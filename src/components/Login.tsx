import { useState, type FormEvent } from 'react';
import { LogIn, RefreshCw, Trophy } from 'lucide-react';
import type { User } from '../../shared/types';
import { useLeague } from '../league';
import { input, label } from '../ui';

export default function Login({ onLogin }: { onLogin: (user: User) => void }) {
  const { users, loading, error, reload } = useLeague();
  const [loginInput, setLoginInput] = useState('');
  const [passInput, setPassInput] = useState('');
  const [loginError, setLoginError] = useState('');

  const names = users.map((u) => u.username).join(', ');

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const found = users.find((u) => u.username.toLowerCase() === loginInput.trim().toLowerCase());
    if (found) onLogin(found);
    else setLoginError(`Nieprawidłowy login.${names ? ` Dostępne: ${names}` : ''}`);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-slate-900/80 border border-slate-800 rounded-2xl p-8 shadow-2xl space-y-6 backdrop-blur">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-blue-600/20 border border-blue-500/30 rounded-2xl flex items-center justify-center mx-auto">
            <Trophy className="w-6 h-6 text-yellow-400" />
          </div>
          <h1 className="text-xl font-bold">Skoki Fantasy PŚ</h1>
          <p className="text-xs text-slate-400">Panel Logowania Ligi</p>
        </div>

        {error && (
          <div className="p-3 bg-red-950/40 border border-red-500/30 rounded-xl text-red-300 text-xs flex items-center justify-between gap-3">
            <span>{error}</span>
            <button onClick={() => void reload()} className="flex items-center gap-1 underline shrink-0">
              <RefreshCw className="w-3 h-3" /> Spróbuj ponownie
            </button>
          </div>
        )}
        {!loading && !error && users.length === 0 && (
          <div className="p-3 bg-yellow-950/30 border border-yellow-500/30 rounded-xl text-yellow-200 text-xs">
            Baza nie zawiera jeszcze żadnych graczy. Dodaj ich zgodnie z instrukcją w README.
          </div>
        )}
        {loginError && (
          <div className="p-3 bg-red-950/40 border border-red-500/30 rounded-xl text-red-300 text-xs">{loginError}</div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className={label}>Login{names && ` (${names})`}</label>
            <input
              type="text"
              value={loginInput}
              onChange={(e) => setLoginInput(e.target.value)}
              required
              autoFocus
              placeholder="Wpisz login..."
              className={input}
            />
          </div>
          <div>
            <label className={label}>Hasło</label>
            <input
              type="password"
              value={passInput}
              onChange={(e) => setPassInput(e.target.value)}
              required
              placeholder="••••••••"
              className={input}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 font-bold text-xs rounded-xl transition shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4" /> {loading ? 'Łączenie z bazą...' : 'Zaloguj do Ligi'}
          </button>
        </form>
      </div>
    </div>
  );
}
