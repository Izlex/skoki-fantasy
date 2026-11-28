import type { ContestRecord, Positions, User } from '../shared/types';

async function request<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(
      path,
      body === undefined
        ? undefined
        : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
    );
  } catch {
    throw new Error('Brak połączenia z serwerem.');
  }
  const data = await res.json().catch(() => ({}));
  // fetch() only throws on network errors, so HTTP errors must be checked explicitly
  if (!res.ok) throw new Error((data as { error?: string }).error || `Błąd serwera (${res.status})`);
  return data as T;
}

export const api = {
  users: () => request<{ users: User[] }>('/api/users'),
  contests: () => request<{ contests: ContestRecord[] }>('/api/contests'),

  updateTeamName: (userId: string, teamName: string) =>
    request('/api/user/update-team', { userId, teamName }),
  updateRoster: (userId: string, mainJumpers: string[], reserveJumper: string | null) =>
    request('/api/user/update-roster', { userId, mainJumpers, reserveJumper }),

  addContest: (name: string, date: string, positions: Positions) =>
    request('/api/contests', { name, date, positions }),
  deleteContest: (id: string) => request('/api/contests/delete', { id }),

  updatePoints: (userId: string, patch: { points?: number; jumperPoints?: Record<string, number>; countedPoints?: Record<string, number> }) =>
    request('/api/admin/update-points', { userId, ...patch }),
  updateCredentials: (userId: string, newUsername: string, newPassword: string) =>
    request('/api/admin/update-credentials', { userId, newUsername, newPassword }),
  reset: (keepRosters: boolean) => request('/api/admin/reset', { keepRosters }),
};
