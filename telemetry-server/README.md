# Bridge Assault diagnostics collector

Tiny Node + Postgres service that stores anonymous diagnostics batches from the game.
The game sends them from `src/game/telemetry.ts` to `VITE_TELEMETRY_URL` (set in `.github/workflows/deploy.yml`).
When that variable is empty, the game sends nothing.

Stored per event: random install id, session id, build, variant (main or v2), kind, and JSON data
(device class, GPU name, frame-time summary per run, run outcome, error messages). No IPs, names or saves.

Env: `DATABASE_URL`, `ADMIN_TOKEN` (for `GET /v1/summary`), optional `ALLOWED_ORIGINS`.
