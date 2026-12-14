# Bridge Assault diagnostics collector

Tiny Node service (built-in SQLite, no dependencies) that stores anonymous diagnostics batches from the game.
The game sends them from `src/game/telemetry.ts` to `VITE_TELEMETRY_URL` (set in `.github/workflows/deploy.yml`).
When that variable is empty, the game sends nothing.

Stored per event: random install id, session id, build, variant (main; older rows may say v2), kind, and JSON data
(device class, GPU name, frame-time summary per run, run outcome, error messages). No IPs, names or saves.

Env: `DB_PATH` (/data/telemetry.db), `ADMIN_TOKEN` (for `GET /v1/summary`), optional `ALLOWED_ORIGINS`.

## Leaderboard

The same service runs the Endless leaderboards (today's Daily bridge, Pacific days, and best Endless
distance of all time). Tables `players` and `scores`. A player is the SHA-256 of a random key their browser
keeps; only the name they pick is shown. `nameFilter.mjs` refuses derogatory names (look-alike spellings
included); test it with `node --test tests/leaderboard-names.test.mjs` from the repo root. To take a name
off the boards:

    curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" -d '{"name":"Some Name"}' .../v1/leaderboard/hide

Send `"hidden": false` to put it back. Scores come from the game and are not verified; anything over
20,000 m is ignored.

## Deployment

Railway project `bridge-assault-telemetry` (personal workspace), service `collector`, volume at `/data`,
app sleeping on (set on the service, not in a config file). Public URL:
https://collector-production-ca3b74d7.up.railway.app

Redeploy from this folder with a project token: `RAILWAY_TOKEN=... railway up --service collector --ci`.

Read the data (admin token in `~/.config/bridge-assault/telemetry.env` on John's Mac):

    curl -H "Authorization: Bearer $ADMIN_TOKEN" https://collector-production-ca3b74d7.up.railway.app/v1/summary
    curl -G -H "Authorization: Bearer $ADMIN_TOKEN" --data-urlencode "sql=SELECT ..." .../v1/query
