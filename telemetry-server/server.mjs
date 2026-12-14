// Bridge Assault diagnostics collector. Receives anonymous batches from the game (sendBeacon, text/plain)
// and stores one row per event in a SQLite file (node:sqlite, no dependencies). No IPs or player data are
// stored. Built to run on Railway with app sleeping on and a small volume mounted at /data.
//   POST /v1/events   {install, session, build, variant, events: [{kind, t, ...}]}
//   GET  /v1/summary  (Authorization: Bearer $ADMIN_TOKEN) quick health numbers
//   GET  /v1/query?sql=SELECT...  (Bearer token) read-only ad hoc query
//   GET  /v1/leaderboard?board=daily|lifetime  top 5 named players (public)
//   POST /v1/leaderboard/view   {board, key}  top 5 plus the caller's own place when they are below it
//   POST /v1/leaderboard/name   {key, name}   pick or change a name (checked by nameFilter.mjs)
//   POST /v1/leaderboard/score  {key, daily: {day, metres}, lifetime}   keeps each player's best
//   POST /v1/leaderboard/hide   {name, hidden}  (Bearer token) take a name off the boards
//   GET  /health
import http from 'node:http';
import { createHash } from 'node:crypto';
import { checkName } from './nameFilter.mjs';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const PORT = process.env.PORT || 8080;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const DB_PATH = process.env.DB_PATH || './telemetry.db';
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://johnikoszi.github.io,http://localhost:5173,http://localhost:5174').split(',');

mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY,
    received_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    client_at TEXT,
    install TEXT NOT NULL,
    session TEXT NOT NULL,
    build TEXT,
    variant TEXT,
    kind TEXT NOT NULL,
    data TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS events_kind_time ON events (kind, received_at);
  CREATE INDEX IF NOT EXISTS events_session ON events (session);
  CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    name_key TEXT NOT NULL UNIQUE,
    hidden INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE TABLE IF NOT EXISTS scores (
    player TEXT NOT NULL,
    board TEXT NOT NULL,
    day TEXT NOT NULL,
    metres INTEGER NOT NULL,
    at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (player, board, day)
  );
  CREATE INDEX IF NOT EXISTS scores_board ON scores (board, day, metres DESC);
`);
const insert = db.prepare('INSERT INTO events (client_at, install, session, build, variant, kind, data) VALUES (?, ?, ?, ?, ?, ?, ?)');
// A read-only handle for ad hoc queries, so /v1/query can never change data.
const reader = new DatabaseSync(DB_PATH, { readOnly: true });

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
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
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
  db.exec('BEGIN');
  try {
    for (const e of rows) {
      const { kind, t, ...data } = e;
      const at = Number.isFinite(t) ? new Date(t) : null;
      insert.run(at && !isNaN(at) ? at.toISOString() : null, install, session, str(batch.build, 32), str(batch.variant, 16),
        kind.slice(0, 32), JSON.stringify(data).slice(0, 8000));
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  send(res, 204);
}

// Leaderboard. A player is the SHA-256 of a random key their browser keeps, so nobody can post as them.
// Days are Pacific, matching the game's Daily bridge. Scores are trusted from the client; MAX_METRES and
// the hide endpoint are the guard against made-up ones.
const MAX_METRES = 20000;
const BOARD_SIZE = 5;
const pacific = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' });
const pacificDay = (ms = Date.now()) => pacific.format(new Date(ms));
const playerId = key => (typeof key === 'string' && /^[A-Za-z0-9-]{20,64}$/.test(key) ? createHash('sha256').update(key).digest('hex') : null);
const nameKey = name => name.toLowerCase().replace(/[\s._-]+/g, '');
const metresOk = m => Number.isInteger(m) && m > 0 && m <= MAX_METRES;

const stmt = {
  player: db.prepare('SELECT name, hidden FROM players WHERE id = ?'),
  nameOwner: db.prepare('SELECT id FROM players WHERE name_key = ?'),
  upsertPlayer: db.prepare(`INSERT INTO players (id, name, name_key) VALUES (?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET name = excluded.name, name_key = excluded.name_key, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`),
  upsertScore: db.prepare(`INSERT INTO scores (player, board, day, metres) VALUES (?, ?, ?, ?)
    ON CONFLICT (player, board, day) DO UPDATE SET metres = excluded.metres, at = excluded.at WHERE excluded.metres > scores.metres`),
  myScore: db.prepare('SELECT metres FROM scores WHERE player = ? AND board = ? AND day = ?'),
  rank: db.prepare(`SELECT count(*) + 1 AS rank FROM scores s JOIN players p ON p.id = s.player
    WHERE s.board = ? AND s.day = ? AND p.hidden = 0 AND s.metres > ?`),
  top: db.prepare(`SELECT p.name, s.metres FROM scores s JOIN players p ON p.id = s.player
    WHERE s.board = ? AND s.day = ? AND p.hidden = 0 ORDER BY s.metres DESC, s.at ASC LIMIT ${BOARD_SIZE}`),
  hide: db.prepare('UPDATE players SET hidden = ? WHERE name_key = ?'),
};

async function jsonBody(req) {
  try {
    return JSON.parse(await readBody(req, 4096));
  } catch {
    return null;
  }
}

function boardData(requested, id) {
  const board = requested === 'lifetime' ? 'lifetime' : 'daily';
  const day = board === 'daily' ? pacificDay() : '';
  const out = { board, day, rows: stmt.top.all(board, day), me: null };
  const player = id && stmt.player.get(id);
  const mine = player && !player.hidden && stmt.myScore.get(id, board, day);
  if (mine && !out.rows.some(r => r.name === player.name)) {
    out.me = { name: player.name, metres: mine.metres, rank: stmt.rank.get(board, day, mine.metres).rank };
  }
  return out;
}

function boardView(res, url) {
  res.setHeader('Cache-Control', 'no-store');
  send(res, 200, JSON.stringify(boardData(url.searchParams.get('board'))), 'application/json');
}

async function boardViewFor(req, res, ip) {
  if (!allow(ip)) return send(res, 429, 'slow down');
  const body = await jsonBody(req);
  res.setHeader('Cache-Control', 'no-store');
  send(res, 200, JSON.stringify(boardData(body?.board, playerId(body?.key))), 'application/json');
}

async function setName(req, res, ip) {
  if (!allow(ip)) return send(res, 429, 'slow down');
  const body = await jsonBody(req);
  const id = playerId(body?.key);
  if (!id) return send(res, 400, JSON.stringify({ error: 'Bad request.' }), 'application/json');
  const checked = checkName(body.name);
  if (checked.error) return send(res, 400, JSON.stringify(checked), 'application/json');
  const owner = stmt.nameOwner.get(nameKey(checked.name));
  if (owner && owner.id !== id) return send(res, 409, JSON.stringify({ error: 'That name is taken.' }), 'application/json');
  stmt.upsertPlayer.run(id, checked.name, nameKey(checked.name));
  send(res, 200, JSON.stringify({ name: checked.name }), 'application/json');
}

async function postScore(req, res, ip) {
  if (!allow(ip)) return send(res, 429, 'slow down');
  const body = await jsonBody(req);
  const id = playerId(body?.key);
  const player = id && stmt.player.get(id);
  if (!player) return send(res, 400, JSON.stringify({ error: 'Pick a name first.' }), 'application/json');
  // A run that started before midnight may finish after it, so yesterday's daily still counts.
  const days = [pacificDay(), pacificDay(Date.now() - 864e5)];
  const out = {};
  const daily = body.daily;
  if (daily && days.includes(daily.day) && metresOk(daily.metres)) {
    stmt.upsertScore.run(id, 'daily', daily.day, daily.metres);
  }
  if (metresOk(body.lifetime)) stmt.upsertScore.run(id, 'lifetime', '', body.lifetime);
  for (const [board, day] of [['daily', days[0]], ['lifetime', '']]) {
    const mine = stmt.myScore.get(id, board, day);
    out[board] = mine && !player.hidden ? { metres: mine.metres, rank: stmt.rank.get(board, day, mine.metres).rank } : null;
  }
  send(res, 200, JSON.stringify(out), 'application/json');
}

async function hideName(req, res) {
  if (!authed(req)) return send(res, 401, 'no');
  const body = await jsonBody(req);
  if (typeof body?.name !== 'string') return send(res, 400, 'name required');
  const { changes } = stmt.hide.run(body.hidden === false ? 0 : 1, nameKey(body.name));
  send(res, 200, JSON.stringify({ changed: changes }), 'application/json');
}

const authed = req => ADMIN_TOKEN && req.headers.authorization === `Bearer ${ADMIN_TOKEN}`;

function summary(req, res) {
  if (!authed(req)) return send(res, 401, 'no');
  const q = sql => reader.prepare(sql).all();
  const out = {
    last7d: q(`SELECT kind, count(*) AS n, count(DISTINCT install) AS players
      FROM events WHERE received_at > datetime('now', '-7 days') GROUP BY kind ORDER BY n DESC`),
    fpsByProfile: q(`
      SELECT json_extract(s.data, '$.profile') AS profile, count(*) AS runs,
        round(avg(json_extract(r.data, '$.perf.fpsAvg')), 1) AS fps_avg,
        round(avg(json_extract(r.data, '$.perf.slow50')), 2) AS hitch_pct
      FROM events r JOIN events s ON s.session = r.session AND s.kind = 'session_start'
      WHERE r.kind = 'run_end' AND r.received_at > datetime('now', '-7 days') AND json_type(r.data, '$.perf') = 'object'
      GROUP BY 1 ORDER BY runs DESC`),
    topErrors: q(`SELECT json_extract(data, '$.message') AS message, json_extract(data, '$.where') AS "where", count(*) AS n, max(build) AS build
      FROM events WHERE kind = 'error' AND received_at > datetime('now', '-7 days') GROUP BY 1, 2 ORDER BY n DESC LIMIT 15`),
  };
  send(res, 200, JSON.stringify(out, null, 2), 'application/json');
}

function query(req, res, url) {
  if (!authed(req)) return send(res, 401, 'no');
  const sql = url.searchParams.get('sql') || '';
  if (!/^\s*(select|with)\b/i.test(sql)) return send(res, 400, 'SELECT only');
  try {
    send(res, 200, JSON.stringify(reader.prepare(sql).all().slice(0, 5000)), 'application/json');
  } catch (err) {
    send(res, 400, String(err.message));
  }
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
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0];
    if (req.method === 'GET' && url.pathname === '/v1/leaderboard') return boardView(res, url);
    if (req.method === 'POST' && url.pathname === '/v1/leaderboard/view') return await boardViewFor(req, res, ip);
    if (req.method === 'POST' && url.pathname === '/v1/leaderboard/name') return await setName(req, res, ip);
    if (req.method === 'POST' && url.pathname === '/v1/leaderboard/score') return await postScore(req, res, ip);
    if (req.method === 'POST' && url.pathname === '/v1/leaderboard/hide') return await hideName(req, res);
    if (req.method === 'GET' && url.pathname === '/v1/summary') return summary(req, res);
    if (req.method === 'GET' && url.pathname === '/v1/query') return query(req, res, url);
    if (url.pathname === '/health') return send(res, 200, 'ok');
    send(res, 404, 'not found');
  } catch (err) {
    console.error(err);
    if (!res.headersSent) send(res, 500, 'error');
  }
}).listen(PORT, () => console.log('telemetry listening on', PORT));
