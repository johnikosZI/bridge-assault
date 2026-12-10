// Bridge Assault diagnostics collector. Receives anonymous batches from the game (sendBeacon, text/plain)
// and stores one row per event in Postgres. No IP addresses or player data are stored.
//   POST /v1/events   {install, session, build, variant, events: [{kind, t, ...}]}
//   GET  /v1/summary  (Authorization: Bearer $ADMIN_TOKEN) quick health numbers
//   GET  /health
import http from 'node:http';
import pg from 'pg';

const PORT = process.env.PORT || 8080;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://johnikoszi.github.io,http://localhost:5173,http://localhost:5174').split(',');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 4 });

await pool.query(`
  CREATE TABLE IF NOT EXISTS events (
    id BIGSERIAL PRIMARY KEY,
    received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    client_at TIMESTAMPTZ,
    install TEXT NOT NULL,
    session TEXT NOT NULL,
    build TEXT,
    variant TEXT,
    kind TEXT NOT NULL,
    data JSONB NOT NULL
  );
  CREATE INDEX IF NOT EXISTS events_kind_time ON events (kind, received_at DESC);
  CREATE INDEX IF NOT EXISTS events_install ON events (install);
`);

// Light abuse guard: per-IP token bucket kept in memory only (never stored).
const buckets = new Map();
function allow(ip) {
  const now = Date.now();
  const b = buckets.get(ip) ?? { tokens: 30, at: now };
  b.tokens = Math.min(30, b.tokens + (now - b.at) / 2000);
  b.at = now;
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  buckets.set(ip, b);
  return true;
}
setInterval(() => buckets.clear(), 10 * 60 * 1000).unref();

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : null);

function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
}

function readBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('too large'));
        req.socket.end();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function ingest(req, res) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0];
  if (!allow(ip)) return send(res, 429, 'slow down');
  let batch;
  try {
    batch = JSON.parse(await readBody(req));
  } catch {
    return send(res, 400, 'bad body');
  }
  const install = str(batch?.install, 64);
  const session = str(batch?.session, 32);
  if (!install || !session || !Array.isArray(batch.events)) return send(res, 400, 'bad batch');
  const rows = batch.events.slice(0, 50).filter(e => e && typeof e.kind === 'string');
  if (!rows.length) return send(res, 204);
  const values = [];
  const params = [];
  for (const e of rows) {
    const { kind, t, ...data } = e;
    const at = Number.isFinite(t) ? new Date(t) : null;
    params.push(at && !isNaN(at) ? at.toISOString() : null, install, session, str(batch.build, 32), str(batch.variant, 16), kind.slice(0, 32), JSON.stringify(data));
    const i = params.length;
    values.push(`($${i - 6}, $${i - 5}, $${i - 4}, $${i - 3}, $${i - 2}, $${i - 1}, $${i}::jsonb)`);
  }
  await pool.query(`INSERT INTO events (client_at, install, session, build, variant, kind, data) VALUES ${values.join(',')}`, params);
  send(res, 204);
}

async function summary(req, res) {
  if (!ADMIN_TOKEN || req.headers.authorization !== `Bearer ${ADMIN_TOKEN}`) return send(res, 401, 'no');
  const q = async sql => (await pool.query(sql)).rows;
  const out = {
    last7d: await q(`SELECT kind, count(*)::int AS n, count(DISTINCT install)::int AS players
      FROM events WHERE received_at > now() - interval '7 days' GROUP BY kind ORDER BY n DESC`),
    fpsByProfile: await q(`
      SELECT s.data->>'profile' AS profile, count(*)::int AS runs,
        round(avg((r.data->'perf'->>'fpsAvg')::numeric), 1) AS fps_avg,
        round(avg((r.data->'perf'->>'slow50')::numeric), 2) AS hitch_pct
      FROM events r JOIN events s ON s.session = r.session AND s.kind = 'session_start'
      WHERE r.kind = 'run_end' AND r.received_at > now() - interval '7 days' AND jsonb_typeof(r.data->'perf') = 'object'
      GROUP BY 1 ORDER BY runs DESC`),
    topErrors: await q(`SELECT data->>'message' AS message, data->>'where' AS where, count(*)::int AS n, max(build) AS build
      FROM events WHERE kind = 'error' AND received_at > now() - interval '7 days' GROUP BY 1, 2 ORDER BY n DESC LIMIT 15`),
  };
  send(res, 200, JSON.stringify(out, null, 2), 'application/json');
}

function send(res, status, body = '', type = 'text/plain') {
  res.writeHead(status, body ? { 'Content-Type': type } : {});
  res.end(body);
}

http.createServer(async (req, res) => {
  try {
    cors(req, res);
    const url = new URL(req.url, 'http://x');
    if (req.method === 'OPTIONS') return send(res, 204);
    if (req.method === 'POST' && url.pathname === '/v1/events') return await ingest(req, res);
    if (req.method === 'GET' && url.pathname === '/v1/summary') return await summary(req, res);
    if (url.pathname === '/health') return send(res, 200, 'ok');
    send(res, 404, 'not found');
  } catch (err) {
    console.error(err);
    if (!res.headersSent) send(res, 500, 'error');
  }
}).listen(PORT, () => console.log('telemetry listening on', PORT));
