import { MAX_MAIN_JUMPERS, scoreTeam } from '../../shared/scoring';
import type { Positions } from '../../shared/types';
import type { Env } from '../_lib/db';
import { HttpError, ensureSchema, loadContest, loadContests, loadUsers } from '../_lib/db';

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

      await db
        .prepare('UPDATE users SET main_jumpers = ?, reserve_jumper = ? WHERE id = ?')
        .bind(JSON.stringify(main), reserve, userId)
        .run();
      return json({ success: true });
    }

    // ---------- contests ----------
    if (route === 'POST /api/contests') {
      const body = await readBody(request);
      const name = str(body.name, 'Nazwa konkursu', 80);
      const date = typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : today();
      const positions = cleanPositions(body.positions);

      const users = await loadUsers(db);
      const teams: Record<string, ReturnType<typeof scoreTeam>> = {};
      const statements: D1PreparedStatement[] = [];
      let anyScored = false;

      for (const u of users) {
        const result = scoreTeam(u, positions);
        teams[u.id] = result;
        if (result.jumpers.some((j) => j.position !== null)) anyScored = true;
        const jp = { ...u.jumperPoints };
        const cp = { ...u.countedPoints };
        for (const j of result.jumpers) {
          jp[j.name] = (Number(jp[j.name]) || 0) + j.points; // everything goes to the ranking
          cp[j.name] = (Number(cp[j.name]) || 0) + (j.counted ? j.points : 0); // only TOP 5 count for the team
        }
        statements.push(
          db
            .prepare('UPDATE users SET points = COALESCE(points, 0) + ?, jumper_points = ?, counted_points = ? WHERE id = ?')
            .bind(result.teamPoints, JSON.stringify(jp), JSON.stringify(cp), u.id),
        );
      }
      if (!anyScored) throw new HttpError(400, 'Wpisz pozycję przynajmniej jednego zawodnika z drużyn.');

      const id = crypto.randomUUID();
      statements.push(
        db
          .prepare('INSERT INTO contest_log (id, name, contest_date, payload) VALUES (?, ?, ?, ?)')
          .bind(id, name, date, JSON.stringify(teams)),
      );
      await db.batch(statements); // atomic: points + history are saved together or not at all
      return json({ success: true, id });
    }

    if (route === 'POST /api/contests/delete') {
      const body = await readBody(request);
      const contest = await loadContest(db, str(body.id, 'id'));
      if (!contest) throw new HttpError(404, 'Nie znaleziono konkursu.');

      const users = await loadUsers(db);
      const statements: D1PreparedStatement[] = [];
      for (const u of users) {
        const result = contest.teams[u.id];
        if (!result) continue;
        const jp = { ...u.jumperPoints };
        const cp = { ...u.countedPoints };
        for (const j of result.jumpers) {
          if (j.name in jp) jp[j.name] = Math.max(0, (Number(jp[j.name]) || 0) - j.points);
          if (j.name in cp) cp[j.name] = Math.max(0, (Number(cp[j.name]) || 0) - (j.counted ? j.points : 0));
        }
        statements.push(
          db
            .prepare('UPDATE users SET points = MAX(0, COALESCE(points, 0) - ?), jumper_points = ?, counted_points = ? WHERE id = ?')
            .bind(result.teamPoints, JSON.stringify(jp), JSON.stringify(cp), u.id),
        );
      }
      statements.push(db.prepare('DELETE FROM contest_log WHERE id = ?').bind(contest.id));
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
      await db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).bind(...values, userId).run();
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
      await db.batch([resetUsers, db.prepare('DELETE FROM contest_log')]);
      return json({ success: true });
    }

    return json({ error: 'Nie znaleziono.' }, 404);
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    console.error(err);
    return json({ error: 'Błąd serwera: ' + (err instanceof Error ? err.message : String(err)) }, 500);
  }
};
