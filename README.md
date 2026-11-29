# Skoki Fantasy PŚ

A private fantasy ski-jumping league. Each player drafts **5 main jumpers + 1 reserve** from the World Cup
squads (no jumper can be on two teams). After every contest the finishing positions are entered, positions
turn into points (1st = 100, 2nd = 80, 3rd = 60 … 30th = 1), and each team's score for that contest is its
**best 5 of 6 results**. Every jumper also keeps an individual career total (the "used jumpers" ranking).

Stack: React + Vite + Tailwind (frontend) · Cloudflare Pages Functions (API) · Cloudflare D1 (database).

## Deploying (Cloudflare Pages)

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Environment variable | `NODE_VERSION` = `20` |
| D1 binding (Settings → Bindings) | variable name **`DB`** → your `skoki-db` database (set it for Production *and* Preview) |

Push to GitHub and Cloudflare builds automatically. **Tables are created / upgraded automatically** on the
first request, so there is no manual migration step.

Empty database? Add the players once:
`npx wrangler d1 execute skoki-db --remote --file=./seed.sql`

> `wrangler.toml` deliberately has no `pages_build_output_dir`, so Cloudflare keeps using the dashboard
> settings above. Adding that key would make the file override your dashboard bindings.

## Local development

```bash
npm install
npm run cf:dev      # builds, then serves site + API + local D1 on http://localhost:8788
npm run dev         # optional: Vite hot-reload on :3000 (proxies /api to :8788)
```

## Quality checks

```bash
npm test            # scoring unit tests (vitest)
npm run typecheck   # TypeScript for the app and for the API
npm run check       # typecheck + tests + build – run before pushing
```
GitHub Actions (`.github/workflows/ci.yml`) runs the same on every push. `npm run build` itself stays a plain
`vite build` so a type warning can never block a deploy – CI is where type errors show up.

Commit `package-lock.json` after your first `npm install` so builds are reproducible.

## Project layout

```
shared/      scoring rules, jumper list, types – used by BOTH frontend and API
functions/   Cloudflare Pages Functions (API under /api/*) + DB helpers / auto-migration
src/         React app (components/ = one file per screen)
tests/       unit tests for the scoring rules
schema.sql   documentation of the tables (applied automatically, see above)
```

## API (all JSON, same origin)

`GET /api/users` · `GET /api/contests` · `POST /api/contests` · `POST /api/contests/void` ·
`GET /api/corrections` · `GET /api/export` ·
`POST /api/user/update-team` · `POST /api/user/update-roster` · `POST /api/admin/update-points` ·
`POST /api/admin/update-credentials` · `POST /api/admin/reset` · `GET /api/health`

## Notes

- Login is intentionally simple (username only) because this is a local game among friends.
- Every jumper has two point tallies: **W tabeli** (results that counted for the team – best 5 of 6) and
  **W rankingu** (all of his points). A result that was dropped from the team total still goes to the
  individual ranking and the history, and is shown in red ("poza TOP 5") in the league table.
  The admin panel can edit both tallies per jumper (changing "W tabeli" shifts the ranking value and the
  team total by the same amount until you type over them).
- **Progres drużynowy** (own tab): a line per team showing totals after each contest, with the contest dates under the
  chart, and a "Miejsce" view showing league places. It is drawn only from the snapshots stored with each contest, in the
  order the contests were entered, so manual corrections cannot rewrite it. Contests saved before snapshots existed and
  cancelled contests are not drawn; nothing is estimated.
- **Nothing is deleted.** Cancelling a contest takes its points back but keeps the record (marked "ANULOWANY"),
  and a reset keeps all contests in the history as cancelled. Each saved contest stores a snapshot of the league
  right after it (team totals, league places, every jumper's points); snapshots are never rewritten, so later
  corrections cannot change history. Contests saved before snapshots existed simply have none.
- Every manual correction (team points, jumper points, roster changes, cancelled contests, resets) is written to
  the correction log with the old and the new value (History tab → "Historia korekt").
- Saving a contest is idempotent: each entry carries a request id, so a double click or a retry is scored once.
- Admin → "Pobierz kopię zapasową" exports teams, all contests with snapshots and the correction log (no passwords).
- Points are always calculated on the server, in one database transaction together with the history entry,
  so a double-click or two open tabs cannot double-count a contest, and any contest can be undone exactly.
