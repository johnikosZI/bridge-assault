import { endlessDay } from './endless';
import type { SaveData } from './types';

/**
 * Endless leaderboards: today's Daily bridge and best Endless distance of all time. They live on the
 * diagnostics collector (telemetry-server), which also checks names. Nothing is sent until the player
 * picks a name. The browser keeps a random key that proves which player it is; the name is the only
 * thing other players see.
 */
const EVENTS_URL: string = import.meta.env.VITE_TELEMETRY_URL || '';
const BASE = EVENTS_URL ? new URL(EVENTS_URL).origin : '';
const STORE_KEY = 'bridge_assault_board';

export type Board = 'daily' | 'lifetime';
export interface BoardRow { name: string; metres: number }
export interface BoardView {
  board: Board;
  day: string;
  /** Top 5. */
  rows: BoardRow[];
  /** This player's own place, only when they are below the top 5. */
  me: (BoardRow & { rank: number }) | null;
}
export type Placing = { metres: number; rank: number } | null;
export interface Placings { daily: Placing; lifetime: Placing }

interface Identity { key: string; name: string | null }

export const leaderboardAvailable = (): boolean => !!BASE;

function identity(): Identity {
  try {
    const stored = JSON.parse(localStorage.getItem(STORE_KEY) || 'null') as Identity | null;
    if (stored?.key) return stored;
  } catch { /* fall through to a new key */ }
  const key = crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const fresh = { key, name: null };
  remember(fresh);
  return fresh;
}

function remember(id: Identity): void {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(id)); } catch { /* private mode: name lasts this visit */ }
}

export const playerName = (): string | null => identity().name;

// text/plain keeps these simple requests, so the browser skips the CORS preflight.
async function post<T>(path: string, body: object): Promise<T> {
  const res = await fetch(BASE + path, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain' } });
  const data = await res.json().catch(() => ({ error: res.status === 429 ? 'Too many tries. Wait a moment.' : 'Could not reach the leaderboard.' }));
  if (!res.ok) throw new Error(data.error || 'Could not reach the leaderboard.');
  return data as T;
}

export function fetchBoard(board: Board): Promise<BoardView> {
  return post<BoardView>('/v1/leaderboard/view', { board, key: identity().key });
}

/** Saves the name and returns it as the server tidied it. Throws with a message to show on refusal. */
export async function choosePlayerName(name: string): Promise<string> {
  const id = identity();
  const out = await post<{ name: string }>('/v1/leaderboard/name', { key: id.key, name });
  remember({ ...id, name: out.name });
  return out.name;
}

/** Sends this save's Endless bests. The server keeps each player's highest, so sending again is harmless. */
export async function submitBests(save: SaveData): Promise<Placings | null> {
  const id = identity();
  if (!BASE || !id.name) return null;
  const today = endlessDay();
  const daily = save.dailyEndlessBest?.day === today && save.dailyEndlessBest.metres > 0 ? save.dailyEndlessBest : undefined;
  return post<Placings>('/v1/leaderboard/score', { key: id.key, daily, lifetime: save.bestEndlessDistance || undefined });
}
