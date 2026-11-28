import { useState, type FormEvent } from 'react';
import { Edit3 } from 'lucide-react';
import type { User } from '../../shared/types';
import { api } from '../api';
import { useLeague } from '../league';
import { btnPrimary, card, input, label } from '../ui';

export default function TeamSettings({ me }: { me: User }) {
  const { run, busy } = useLeague();
  const [name, setName] = useState(me.teamName);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(() => api.updateTeamName(me.id, name.trim()), 'Nazwa drużyny zapisana.');
  };

  return (
    <div className={`${card} max-w-xl`}>
      <h2 className="text-lg font-bold mb-4 text-slate-200 flex items-center gap-2">
        <Edit3 className="w-5 h-5 text-blue-400" /> Zmień Nazwę Swojej Drużyny
      </h2>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className={label}>Nazwa Drużyny</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            required
            className={input}
          />
        </div>
        <button type="submit" disabled={busy || !name.trim() || name.trim() === me.teamName} className={btnPrimary}>
          Zapisz nazwę
        </button>
      </form>
    </div>
  );
}
