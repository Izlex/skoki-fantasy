import { MAX_MAIN_JUMPERS, scoreTeam } from '../../shared/scoring';
import { applyResult, buildSnapshot, type AppliedResult } from '../../shared/snapshot';
import type { Positions, TeamContestResult } from '../../shared/types';
import type { Env } from '../_lib/db';
import { HttpError, ensureSchema, loadContest, loadContests, loadCorrections, loadUsers, logCorrection } from '../_lib/db';

const JSON_HEADERS = { 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' };

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });

async function readBody(request: Request): Promise<Record<string, any>> {
  try {
    const body = await request.json();
    if (body && typeof body === 'object') return body as Record<string, any>;
  } catch {
    /* fall through */
  }
  throw new HttpError(400, 'Nieprawidłowe dane w żądaniu.');
}

const str = (v: unknown, field: string, max = 60): string => {
  if (typeof v !== 'string' || !v.trim()) throw new HttpError(400, `Pole „${field}” jest wymagane.`);
  if (v.trim().length > max) throw new HttpError(400, `Pole „${field}” jest za długie (max ${max} znaków).`);
  return v.trim();
};

const int = (v: unknown, field: string): number => {
  const n = Number(v);
  if (!Number.isInteger(n)) throw new HttpError(400, `Pole „${field}” musi być liczbą całkowitą.`);
  return n;
};

function cleanJumperPoints(v: unknown): Record<string, number> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new HttpError(400, 'Nieprawidłowe punkty zawodników.');
  const out: Record<string, number> = {};
  for (const [name, pts] of Object.entries(v as Record<string, unknown>)) {
    out[name] = int(pts, `punkty: ${name}`);
  }
  return out;
}

function cleanPositions(v: unknown): Positions {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new HttpError(400, 'Brak wyników konkursu.');
  const out: Positions = {};
  for (const [name, pos] of Object.entries(v as Record<string, unknown>)) {
    if (pos === null || pos === '' || pos === undefined) continue;
    const n = Number(pos);
    if (!Number.isInteger(n) || n < 1 || n > 500) throw new HttpError(400, `Nieprawidłowa pozycja dla: ${name}`);
    out[name] = n;
  }
  return out;
}

const today = () => new Date().toISOString().slice(0, 10);

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  const route = `${request.method} ${path}`;
  const db = env.DB;

  try {
    if (route === 'GET /api/health') return json({ status: 'ok' });
    if (!db) throw new HttpError(500, 'Brak powiązania z bazą D1 (binding „DB”). Sprawdź ustawienia projektu w Cloudflare.');
    await ensureSchema(db);

    // ---------- read ----------
    if (route === 'GET /api/users') return json({ users: await loadUsers(db) });
    if (route === 'GET /api/contests') return json({ contests: await loadContests(db) });
    if (route === 'GET /api/corrections') return json({ corrections: await loadCorrections(db) });

    // Full export of the league data for backups (passwords are deliberately NOT included).
    if (route === 'GET /api/export') {
      return json({
        app: 'skoki-fantasy',
        schemaVersion: 3,
        exportedAt: new Date().toISOString(),
        users: await loadUsers(db),
        contests: await loadContests(db, 100000),
        corrections: await loadCorrections(db, 100000),
      });
    }

    // ---------- player actions ----------
    if (route === 'POST /api/user/update-team') {
      const body = await readBody(request);
      const teamName = str(body.teamName, 'Nazwa drużyny', 40);
      await db.prepare('UPDATE users SET team_name = ? WHERE id = ?').bind(teamName, str(body.userId, 'userId')).run();
      return json({ success: true });
    }

    if (route === 'POST /api/user/update-roster') {
      const body = await readBody(request);
      const userId = str(body.userId, 'userId');
      if (!Array.isArray(body.mainJumpers)) throw new HttpError(400, 'Nieprawidłowy skład.');
      const main: string[] = body.mainJumpers.map((n: unknown) => str(n, 'Skoczek', 80));
      const reserve: string | null = body.reserveJumper ? str(body.reserveJumper, 'Rezerwowy', 80) : null;

      if (main.length > MAX_MAIN_JUMPERS) throw new HttpError(400, `Maksymalnie ${MAX_MAIN_JUMPERS} skoczków w składzie głównym.`);
      const mine = reserve ? [...main, reserve] : main;
      if (new Set(mine).size !== mine.length) throw new HttpError(409, 'Ten sam skoczek występuje w składzie dwa razy.');

      for (const other of await loadUsers(db)) {
        if (other.id === userId) continue;
        const taken = [...other.mainJumpers, ...(other.reserveJumper ? [other.reserveJumper] : [])];
        const clash = mine.find((n) => taken.includes(n));
        if (clash) throw new HttpError(409, `${clash} jest już w drużynie „${other.teamName}” (${other.username}).`);
      }

      const before = (await loadUsers(db)).find((u) => u.id === userId);
      const describe = (m: string[], r: string | null) => `${m.join(', ') || '—'} | Rez.: ${r ?? '—'}`;
      const statements = [
        db.prepare('UPDATE users SET main_jumpers = ?, reserve_jumper = ? WHERE id = ?').bind(JSON.stringify(main), reserve, userId),
      ];
      if (before && describe(before.mainJumpers, before.reserveJumper) !== describe(main, reserve)) {
        statements.push(
          logCorrection(db, {
            kind: 'roster',
            userId,
            teamName: before.teamName,
            oldValue: describe(before.mainJumpers, before.reserveJumper),
            newValue: describe(main, reserve),
          }),
        );
      }
      await db.batch(statements);
      return json({ success: true });
    }

    // ---------- contests ----------
    if (route === 'POST /api/contests') {
      const body = await readBody(request);
      const name = str(body.name, 'Nazwa konkursu', 80);
      const date = typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : today();
      const positions = cleanPositions(body.positions);
      const requestId = typeof body.requestId === 'string' && /^[\w-]{8,64}$/.test(body.requestId) ? body.requestId : null;

      // Same entry sent twice (double click, retry after a lost response) -> never scored twice.
      if (requestId) {
        const existing = await db.prepare('SELECT id FROM contest_log WHERE request_id = ?').bind(requestId).first<{ id: string }>();
        if (existing) return json({ success: true, id: existing.id, duplicate: true });
      }

      const users = await loadUsers(db);
      const teams: Record<string, TeamContestResult> = {};
      const after: Record<string, AppliedResult> = {};
      const statements: D1PreparedStatement[] = [];
      let anyScored = false;

      for (const u of users) {
        const result = scoreTeam(u, positions);
        teams[u.id] = result;
        if (result.jumpers.some((j) => j.position !== null)) anyScored = true;
        const applied = applyResult(u, result);
        after[u.id] = applied;
        statements.push(
          db
            .prepare('UPDATE users SET points = COALESCE(points, 0) + ?, jumper_points = ?, counted_points = ? WHERE id = ?')
            .bind(result.teamPoints, JSON.stringify(applied.jumperPoints), JSON.stringify(applied.countedPoints), u.id),
        );
      }
      if (!anyScored) throw new HttpError(400, 'Wpisz pozycję przynajmniej jednego zawodnika z drużyn.');

      // Frozen picture of the league right after this contest. It is never rewritten later.
      const snapshot = buildSnapshot(users, after);
      const id = crypto.randomUUID();
      statements.push(
        db
          .prepare('INSERT INTO contest_log (id, name, contest_date, payload, snapshot, request_id) VALUES (?, ?, ?, ?, ?, ?)')
          .bind(id, name, date, JSON.stringify(teams), JSON.stringify(snapshot), requestId),
      );
      try {
        await db.batch(statements); // atomic: points + history + snapshot are saved together or not at all
      } catch (err) {
        // two identical requests at the same moment: the unique request id rejects the second one
        if (requestId && String(err).includes('UNIQUE')) {
          const existing = await db.prepare('SELECT id FROM contest_log WHERE request_id = ?').bind(requestId).first<{ id: string }>();
          if (existing) return json({ success: true, id: existing.id, duplicate: true });
        }
        throw err;
      }
      return json({ success: true, id });
    }

    // Cancelling a contest takes its points back but KEEPS the record (marked as cancelled).
    if (route === 'POST /api/contests/void' || route === 'POST /api/contests/delete') {
      const body = await readBody(request);
      const contest = await loadContest(db, str(body.id, 'id'));
      if (!contest) throw new HttpError(404, 'Nie znaleziono konkursu.');
      if (contest.status === 'voided') throw new HttpError(409, 'Ten konkurs jest już anulowany.');
      const reason = typeof body.reason === 'string' && body.reason.trim() ? body.reason.trim().slice(0, 200) : null;

      const users = await loadUsers(db);
      const statements: D1PreparedStatement[] = [];
      const removed: string[] = [];
      for (const u of users) {
        const result = contest.teams[u.id];
        if (!result) continue;
        const jp = { ...u.jumperPoints };
        const cp = { ...u.countedPoints };
        for (const j of result.jumpers) {
          if (j.name in jp) jp[j.name] = Math.max(0, (Number(jp[j.name]) || 0) - j.points);
          if (j.name in cp) cp[j.name] = Math.max(0, (Number(cp[j.name]) || 0) - (j.counted ? j.points : 0));
        }
        removed.push(`${u.teamName} −${result.teamPoints}`);
        statements.push(
          db
            .prepare('UPDATE users SET points = MAX(0, COALESCE(points, 0) - ?), jumper_points = ?, counted_points = ? WHERE id = ?')
            .bind(result.teamPoints, JSON.stringify(jp), JSON.stringify(cp), u.id),
        );
      }
      statements.push(
        db
          .prepare("UPDATE contest_log SET status = 'voided', voided_at = CURRENT_TIMESTAMP, void_reason = ? WHERE id = ?")
          .bind(reason, contest.id),
      );
      statements.push(
        logCorrection(db, {
          kind: 'contest_void',
          contestId: contest.id,
          contestName: contest.name,
          oldValue: 'aktywny',
          newValue: 'anulowany',
          note: [reason, `Odjęto punkty: ${removed.join(', ')}`].filter(Boolean).join(' · '),
        }),
      );
      await db.batch(statements);
      return json({ success: true });
    }

    // ---------- admin ----------
    if (route === 'POST /api/admin/update-points') {
      const body = await readBody(request);
      const userId = str(body.userId, 'userId');
      const current = (await loadUsers(db)).find((u) => u.id === userId);
      if (!current) throw new HttpError(404, 'Nie znaleziono gracza.');

      const sets: string[] = [];
      const values: (string | number)[] = [];
      if (body.points !== undefined) {
        sets.push('points = ?');
        values.push(int(body.points, 'Punkty'));
      }
      let jp = current.jumperPoints;
      let cp = current.countedPoints;
      if (body.jumperPoints !== undefined) {
        jp = cleanJumperPoints(body.jumperPoints);
        sets.push('jumper_points = ?');
        values.push(JSON.stringify(jp));
      }
      if (body.countedPoints !== undefined) {
        cp = cleanJumperPoints(body.countedPoints);
        sets.push('counted_points = ?');
        values.push(JSON.stringify(cp));
      }
      if (sets.length === 0) throw new HttpError(400, 'Brak danych do zapisania.');

      // Points that counted for the team are a part of the jumper's total, never more.
      if (body.jumperPoints !== undefined || body.countedPoints !== undefined) {
        for (const [name, counted] of Object.entries(cp)) {
          if (counted > (jp[name] ?? 0)) {
            throw new HttpError(400, `${name}: punkty w tabeli (${counted}) nie mogą być większe niż w rankingu (${jp[name] ?? 0}).`);
          }
        }
      }
      // Every changed value is written to the correction log together with the change itself.
      const statements: D1PreparedStatement[] = [db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).bind(...values, userId)];
      if (body.points !== undefined && int(body.points, 'Punkty') !== current.points) {
        statements.push(logCorrection(db, { kind: 'team_points', userId, teamName: current.teamName, oldValue: current.points, newValue: int(body.points, 'Punkty') }));
      }
      const diff = (kind: 'jumper_points' | 'counted_points', before: Record<string, number>, next: Record<string, number>) => {
        for (const name of new Set([...Object.keys(before), ...Object.keys(next)])) {
          const a = Number(before[name]) || 0;
          const b = Number(next[name]) || 0;
          if (a !== b) statements.push(logCorrection(db, { kind, userId, teamName: current.teamName, jumper: name, oldValue: a, newValue: b }));
        }
      };
      if (body.jumperPoints !== undefined) diff('jumper_points', current.jumperPoints, jp);
      if (body.countedPoints !== undefined) diff('counted_points', current.countedPoints, cp);
      await db.batch(statements);
      return json({ success: true });
    }

    if (route === 'POST /api/admin/update-credentials') {
      const body = await readBody(request);
      const userId = str(body.userId, 'userId');
      const newUsername = str(body.newUsername, 'Login', 40);
      const newPassword = str(body.newPassword, 'Hasło', 80);
      try {
        await db
          .prepare('UPDATE users SET username = ?, password_hash = ? WHERE id = ?')
          .bind(newUsername, newPassword, userId)
          .run();
      } catch (err) {
        if (String(err).includes('UNIQUE')) throw new HttpError(409, 'Taki login już istnieje.');
        throw err;
      }
      return json({ success: true });
    }

    if (route === 'POST /api/admin/reset') {
      const body = await readBody(request);
      const keepRosters = body.keepRosters === true;
      const resetUsers = keepRosters
        ? db.prepare("UPDATE users SET points = 0, jumper_points = '{}', counted_points = '{}'")
        : db.prepare("UPDATE users SET points = 0, jumper_points = '{}', counted_points = '{}', main_jumpers = '[]', reserve_jumper = NULL");
      await db.batch([
        resetUsers,
        // the contests stay in the history, marked as cancelled by the reset (nothing is deleted)
        db.prepare("UPDATE contest_log SET status = 'voided', voided_at = CURRENT_TIMESTAMP, void_reason = 'Reset ligi' WHERE status = 'active'"),
        logCorrection(db, {
          kind: 'reset',
          note: keepRosters ? 'Wyzerowano punkty. Składy zostały. Konkursy oznaczone jako anulowane.' : 'Pełny reset: punkty i składy. Konkursy oznaczone jako anulowane.',
        }),
      ]);
      return json({ success: true });
    }

    return json({ error: 'Nie znaleziono.' }, 404);
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    console.error(err);
    return json({ error: 'Błąd serwera: ' + (err instanceof Error ? err.message : String(err)) }, 500);
  }
};
