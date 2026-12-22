import { endlessDay } from './endless';
import { activeSlot } from './storage';

/**
 * Ghost armies: a Daily Bridge run kept as a small track (where the squad stood, how far it had got and
 * how big it was), raced later as a see-through army. Friends swap ghosts by link: the track rides in
 * the address after the #, which browsers never send to a server.
 *
 * A ghost is only ever watched. Nothing here feeds back into the run, its score or its random numbers.
 */

/** One recorded quantity as straight lines between points: seconds, and the value at each. */
export interface Channel { t: Float32Array; v: Float32Array }
export interface GhostTrack {
  /** The Pacific day whose bridge this was run on. */
  day: string;
  /** Final distance, rounded exactly as the leaderboard rounds it. */
  metres: number;
  /** Time on the bridge. The clock stops with the game: pauses and perk drafts do not count. */
  seconds: number;
  /** Overrun, rather than ended by the player. */
  fell: boolean;
  distance: Channel;
  x: Channel;
  squad: Channel;
}

// ---------------------------------------------------------------------------
// Track <-> text
// ---------------------------------------------------------------------------

const VERSION = 1;
/** With the longest name and the live address this keeps a whole link under 1,500 characters. */
export const MAX_CODE = 1340;
const MAX_SECONDS = 3 * 3600;
const MAX_METRES = 150_000;
const MAX_POINTS = 1100;
const MAX_SQUAD = 9999;
const MAX_X = 8;
/** Faster than the bridge ever scrolls (13.8 m/s), so a made-up ghost cannot teleport. */
const MAX_SPEED = 20;
/** Shorter runs are not worth racing. */
const MIN_METRES = 25;

// Everything is sent as whole numbers: tenths of a second, half metres, tenths across the deck, soldiers.
const TICKS = 10;
const UNITS = { distance: 2, x: 10, squad: 1 } as const;
const CHANNELS = ['distance', 'x', 'squad'] as const;

/** Text apps drop a trailing - or _ from a link. Ending on a letter also shows that nothing was cut off. */
const END = 'z';
const CODE = new RegExp(`^[A-Za-z0-9_-]{16,${MAX_CODE - 1}}${END}$`);

function dayNumber(day: string): number {
  const n = /^20\d\d-\d\d-\d\d$/.test(day) ? Number(day.replaceAll('-', '')) : 0;
  return n && dayText(n) === day ? n : 0;
}

/** Null unless the number names a real date. */
function dayText(n: number): string | null {
  const y = Math.floor(n / 10000), m = Math.floor(n / 100) % 100, d = n % 100;
  if (y < 2024 || y > 2099) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.toISOString().slice(0, 10) : null;
}

function checksum(bytes: ArrayLike<number>, length: number): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < length; i++) h = Math.imul(h ^ bytes[i], 0x01000193);
  return (h ^ (h >>> 16)) & 0xffff;
}

/** Fewest points that keep every dropped one within `slack` of the line (Ramer-Douglas-Peucker). */
function simplify(t: Int32Array, v: Int32Array, slack: (value: number) => number): number[] {
  const last = t.length - 1;
  const keep = new Uint8Array(t.length);
  keep[0] = keep[last] = 1;
  const spans = [0, last];
  while (spans.length) {
    const b = spans.pop()!, a = spans.pop()!;
    let worst = 1, at = -1;
    const slope = (v[b] - v[a]) / (t[b] - t[a]);
    for (let i = a + 1; i < b; i++) {
      const miss = Math.abs(v[i] - v[a] - slope * (t[i] - t[a])) / slack(v[i]);
      if (miss > worst) { worst = miss; at = i; }
    }
    if (at < 0) continue;
    keep[at] = 1;
    spans.push(a, at, at, b);
  }
  const kept: number[] = [];
  for (let i = 0; i <= last; i++) if (keep[i]) kept.push(i);
  return kept;
}

/** Turns a track into link-safe text of at most `limit` characters, dropping detail until it fits. */
export function encodeGhost(track: GhostTrack, limit = MAX_CODE): string | null {
  const day = dayNumber(track.day);
  if (!day || track.metres < 1 || track.metres > MAX_METRES || track.seconds > MAX_SECONDS) return null;
  const whole = CHANNELS.map(name => ({
    t: Int32Array.from(track[name].t, s => Math.round(s * TICKS)),
    v: Int32Array.from(track[name].v, n => Math.round(n * UNITS[name])),
  }));
  for (let coarse = 1; ; coarse *= 1.4) {
    const bytes: number[] = [VERSION];
    const varint = (n: number) => {
      for (; n > 127; n >>>= 7) bytes.push(n & 127 | 128);
      bytes.push(n);
    };
    varint(day);
    varint(track.metres);
    varint(Math.round(track.seconds * TICKS));
    bytes.push(track.fell ? 1 : 0);
    // How far off a dropped point may be. The distance decides who is winning, so it blurs slowest.
    const slack = [
      () => Math.sqrt(coarse),
      () => 1.2 * coarse,
      (n: number) => (0.6 + n * 0.02) * coarse,
    ];
    whole.forEach(({ t, v }, c) => {
      const kept = simplify(t, v, slack[c]);
      varint(kept.length);
      let time = 0, value = 0;
      for (const i of kept) {
        varint(t[i] - time);
        const step = v[i] - value;
        varint(step < 0 ? -step * 2 - 1 : step * 2);
        time = t[i];
        value = v[i];
      }
    });
    const sum = checksum(bytes, bytes.length);
    bytes.push(sum >> 8, sum & 255);
    if (Math.ceil(bytes.length * 4 / 3) + 1 <= limit) {
      return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '') + END;
    }
    // Two points a channel is as coarse as it gets (about 60 characters)
    if (coarse > 1e9) return null;
  }
}

/** Reads a stranger's text. Anything that is not exactly a sane ghost gives null. */
export function decodeGhost(code: unknown): GhostTrack | null {
  if (typeof code !== 'string' || code.length > MAX_CODE || !CODE.test(code)) return null;
  let raw: string;
  try { raw = atob(code.slice(0, -END.length).replaceAll('-', '+').replaceAll('_', '/')); } catch { return null; }
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
  const end = bytes.length - 2;
  if (bytes[0] !== VERSION || end < 1 || checksum(bytes, end) !== (bytes[end] << 8 | bytes[end + 1])) return null;
  let at = 1;
  /** NaN past the end or beyond 28 bits, and every check below is written so that NaN fails it. */
  const varint = (): number => {
    let n = 0;
    for (let shift = 0; shift < 28; shift += 7) {
      if (at >= end) return NaN;
      const byte = bytes[at++];
      n |= (byte & 127) << shift;
      if (byte < 128) return n;
    }
    return NaN;
  };
  const day = dayText(varint());
  const metres = varint();
  const ticks = varint();
  const fell = varint();
  if (!day || !(metres >= 1 && metres <= MAX_METRES) || !(ticks >= 1 && ticks <= MAX_SECONDS * TICKS) || !(fell <= 1)) return null;

  const channel = (name: typeof CHANNELS[number]): Channel | null => {
    const count = varint();
    if (!(count >= 2 && count <= MAX_POINTS)) return null;
    const unit = UNITS[name];
    const low = name === 'x' ? -MAX_X * unit : 0;
    const high = name === 'x' ? MAX_X * unit : name === 'squad' ? MAX_SQUAD : metres * unit;
    const t = new Float32Array(count), v = new Float32Array(count);
    let time = 0, value = 0;
    for (let i = 0; i < count; i++) {
      const wait = varint();
      const folded = varint();
      const step = folded & 1 ? -(folded + 1) / 2 : folded / 2;
      if (!(i ? wait >= 1 : wait === 0) || !(folded >= 0)) return null;
      time += wait;
      value += step;
      if (!(time <= ticks) || !(value >= low && value <= high)) return null;
      // Rounding may add a metre or so to a short step, but never real speed
      if (name === 'distance' && (step < 0 || step / unit > MAX_SPEED * wait / TICKS + 2)) return null;
      t[i] = time / TICKS;
      v[i] = value / unit;
    }
    return time === ticks && (name !== 'distance' || value === high) ? { t, v } : null;
  };
  const distance = channel('distance');
  const x = distance && channel('x');
  const squad = x && channel('squad');
  return squad && at === end ? { day, metres, seconds: ticks / TICKS, fell: fell === 1, distance: distance!, x: x!, squad } : null;
}

// ---------------------------------------------------------------------------
// Recording
// ---------------------------------------------------------------------------

/** Five looks a second to begin with. A full buffer drops every other one and looks half as often. */
export class GhostRecorder {
  private readonly room = 1024;
  private readonly distance = new Float32Array(this.room + 1);
  private readonly x = new Float32Array(this.room + 1);
  private readonly squad = new Float32Array(this.room + 1);
  private count = 0;
  /** Tenths of a second between samples. */
  private every = 2;

  reset(): void {
    this.count = 0;
    this.every = 2;
  }

  sample(seconds: number, distance: number, x: number, squad: number): void {
    while (seconds * TICKS >= this.count * this.every) {
      if (this.count === this.room) {
        this.count >>= 1;
        this.every *= 2;
        for (let i = 1; i < this.count; i++) {
          this.distance[i] = this.distance[i * 2];
          this.x[i] = this.x[i * 2];
          this.squad[i] = this.squad[i * 2];
        }
        continue;
      }
      this.put(this.count++, distance, x, squad);
    }
  }

  private put(i: number, distance: number, x: number, squad: number): void {
    this.distance[i] = distance;
    this.x[i] = Math.max(-MAX_X, Math.min(MAX_X, x));
    this.squad[i] = Math.max(0, Math.min(MAX_SQUAD, Math.floor(squad)));
  }

  /** The finished run, or null when it was too short to race. */
  finish(day: string, seconds: number, distance: number, x: number, squad: number, fell: boolean): GhostTrack | null {
    const metres = Math.round(distance);
    const end = Math.round(seconds * TICKS);
    if (metres < MIN_METRES || end < TICKS) return null;
    let n = this.count;
    while (n > 1 && (n - 1) * this.every >= end) n--;
    this.put(n++, metres, x, fell ? 0 : squad);
    const t = Float32Array.from({ length: n }, (_, i) => (i === n - 1 ? end : i * this.every) / TICKS);
    // The last stride may have been rounded down to the leaderboard's metre
    const capped = this.distance.slice(0, n).map(d => Math.min(d, metres));
    return {
      day, metres, seconds: end / TICKS, fell,
      distance: { t, v: capped }, x: { t, v: this.x.slice(0, n) }, squad: { t, v: this.squad.slice(0, n) },
    };
  }
}

/** Reads a channel forwards in time. */
class Playhead {
  private i = 0;
  constructor(private readonly channel: Channel) {}
  at(seconds: number): number {
    const { t, v } = this.channel;
    while (this.i < t.length - 2 && t[this.i + 1] <= seconds) this.i++;
    const a = this.i, b = a + 1;
    const k = Math.max(0, Math.min(1, (seconds - t[a]) / (t[b] - t[a])));
    return v[a] + (v[b] - v[a]) * k;
  }
}

// ---------------------------------------------------------------------------
// Ghosts kept on this device
// ---------------------------------------------------------------------------

export interface Rival { track: GhostTrack; code: string; own: boolean; name: string | null }
export type RivalChoice = 'friend0' | 'friend1' | 'own' | 'off';
interface Kept { code: string; name: string | null }

const STORE_KEY = 'bridge_assault_ghosts';
const MAX_FRIENDS = 2;

/** What to call this rival mid-sentence. */
export const armyOf = (r: Pick<Rival, 'own' | 'name'>): string =>
  r.own ? 'your best run' : r.name ? `${r.name}’s army` : 'your friend’s army';

/** Today's ghosts, under a storage key of their own so that no save can be harmed by one. */
export class GhostBook {
  private day = '';
  private own: Rival | null = null;
  private friends: Rival[] = [];
  private choice: RivalChoice | null = null;

  /** Forgets yesterday's ghosts: their bridge is gone. */
  private open(): void {
    const today = endlessDay();
    if (this.day === today) return;
    const first = !this.day;
    this.day = today;
    if (!first) {
      this.own = null;
      this.friends = [];
      return;
    }
    try {
      const kept = JSON.parse(localStorage.getItem(STORE_KEY) || 'null') as Record<string, unknown> | null;
      const read = (entry: unknown, own: boolean): Rival | null => {
        const { code, name } = (entry ?? {}) as Partial<Kept>;
        const track = decodeGhost(code);
        return track?.day === today ? { track, code: code!, own, name: typeof name === 'string' ? name.slice(0, 16) : null } : null;
      };
      this.own = read((kept?.own as Record<string, unknown> | undefined)?.[activeSlot()], true);
      if (Array.isArray(kept?.friends)) {
        this.friends = kept.friends.slice(0, MAX_FRIENDS).map(f => read(f, false)).filter(f => f !== null);
      }
      if (['friend0', 'friend1', 'own', 'off'].includes(kept?.choice as string)) this.choice = kept!.choice as RivalChoice;
    } catch { /* Unreadable or blocked storage: start with no ghosts. */ }
  }

  private write(): void {
    try {
      let own: Record<string, unknown> = {};
      try {
        // The other save slots' bests live beside this one
        const stored = JSON.parse(localStorage.getItem(STORE_KEY) || 'null')?.own;
        if (stored && typeof stored === 'object') own = stored;
      } catch { /* Replace unreadable data. */ }
      const strip = ({ code, name }: Rival): Kept => ({ code, name });
      localStorage.setItem(STORE_KEY, JSON.stringify({
        own: { ...own, [activeSlot()]: this.own ? strip(this.own) : undefined },
        friends: this.friends.map(strip), choice: this.choice,
      }));
    } catch { /* Full or private storage: ghosts last until the page closes. */ }
  }

  get ownBest(): Rival | null {
    this.open();
    return this.own;
  }

  get received(): readonly Rival[] {
    this.open();
    return this.friends;
  }

  /** The latest friend unless the player picked otherwise, then their own best. */
  get selected(): RivalChoice {
    this.open();
    if (this.choice === 'off') return 'off';
    if (this.choice === 'own' && this.own) return 'own';
    if (this.choice === 'friend1' && this.friends[1]) return 'friend1';
    return this.friends.length ? 'friend0' : this.own ? 'own' : 'off';
  }

  select(choice: RivalChoice): void {
    this.open();
    this.choice = choice;
    this.write();
  }

  /** The ghost to run on `day`'s bridge. */
  rivalFor(day: string): Rival | null {
    const choice = this.selected;
    const rival = choice === 'own' ? this.own : choice === 'off' ? null : this.friends[choice === 'friend1' ? 1 : 0];
    return rival?.track.day === day ? rival : null;
  }

  /** Keeps a friend's ghost for today and lines it up to race. */
  receive(code: string, name: string | null): Rival | null {
    this.open();
    const track = decodeGhost(code);
    if (track?.day !== this.day) return null;
    const rival: Rival = { track, code, own: false, name };
    // A second link from the same friend replaces the first
    this.friends = [rival, ...this.friends.filter(f => f.code !== code && (!name || f.name !== name))].slice(0, MAX_FRIENDS);
    this.choice = 'friend0';
    this.write();
    return rival;
  }

  /** Keeps a finished run if it is the best of the day. */
  finished(track: GhostTrack): void {
    this.open();
    if (track.day !== this.day || (this.own && this.own.track.metres >= track.metres)) return;
    const code = encodeGhost(track);
    const stored = code && decodeGhost(code);
    if (!stored) return;
    this.own = { track: stored, code, own: true, name: null };
    this.write();
  }

  forgetOwn(): void {
    this.open();
    this.own = null;
    this.write();
  }
}

export const ghostBook = new GhostBook();

// ---------------------------------------------------------------------------
// The race
// ---------------------------------------------------------------------------

/** How far apart two squads must be before anyone is in front. */
const CLEAR_LEAD = 2;

export type RaceState = 'level' | 'behind' | 'ahead' | 'mark' | 'beaten';
export type RaceEvent = 'pass' | 'fell' | 'win';

/**
 * Who is winning. `behind`, `ahead` and `level` are the player's place while the ghost still runs; once
 * it has stopped, its final distance is the `mark` to reach until it is `beaten`.
 */
export class RaceReferee {
  state: RaceState = 'level';
  private stopped = false;
  /** Drawing level on the way past must not hide that the player had been behind. */
  private trailed = false;

  constructor(private readonly finalMetres: number) {}

  /** Returns what just happened, if anything did. Winning outranks everything and happens once. */
  judge(player: number, ghost: number, ghostStopped: boolean): RaceEvent | null {
    const justStopped = ghostStopped && !this.stopped;
    this.stopped = ghostStopped;
    if (this.state === 'beaten') return justStopped ? 'fell' : null;
    // Rounded like the leaderboard, so a win here is a win there
    if (Math.round(player) > this.finalMetres) {
      this.state = 'beaten';
      return 'win';
    }
    if (ghostStopped) {
      this.state = 'mark';
      return justStopped ? 'fell' : null;
    }
    const lead = player - ghost;
    if (lead >= CLEAR_LEAD && this.state !== 'ahead') {
      const overtook = this.trailed;
      this.state = 'ahead';
      this.trailed = false;
      return overtook ? 'pass' : null;
    }
    if (lead <= -CLEAR_LEAD) {
      this.state = 'behind';
      this.trailed = true;
    } else if (Math.abs(lead) < CLEAR_LEAD / 2) this.state = 'level';
    return null;
  }
}

/** What the screen shows about the race. One object, rewritten in place. */
export interface RaceView {
  rival: Rival;
  state: RaceState;
  /** Whole metres the ghost (or its final mark) is in front of the player: negative once passed. */
  gap: number;
  /** The latest thing worth shouting about, and a number that changes with each. */
  moment: string;
  moments: number;
}

export interface GhostFigure {
  /** Draws the ghost `ahead` metres past the player's squad. */
  show(x: number, ahead: number, squad: number, marching: boolean, dt: number): void;
  celebrate(): void;
  /** The army gives way, over a second or so. */
  fall(dt: number, ahead: number): void;
  hide(): void;
}

function momentText(event: RaceEvent, rival: Rival): string {
  if (event === 'win') return rival.own ? 'New best run today!' : `You beat ${armyOf(rival)}!`;
  if (event === 'pass') return rival.own ? 'Ahead of your best!' : `You passed ${rival.name ?? 'your friend'}!`;
  const who = armyOf(rival);
  return `${who[0].toUpperCase()}${who.slice(1)} ${rival.own ? 'ended here' : rival.track.fell ? 'fell!' : 'stopped!'}`;
}

const LAST_STAND_SECONDS = 1.5;

/** Records the Daily run being played and runs the chosen ghost beside it. */
export class GhostRun {
  view: RaceView | null = null;
  private readonly recorder = new GhostRecorder();
  private day: string | null = null;
  private seconds = 0;
  private x = 0;
  private squad = 0;
  private lastGhost = 0;
  private referee: RaceReferee | null = null;
  private distanceAt!: Playhead;
  private xAt!: Playhead;
  private squadAt!: Playhead;
  /** An overrun army is drawn at its size from here on, so that an army falls and not its last soldier. */
  private lastStand = 0;

  constructor(private readonly figure: GhostFigure, private readonly book: GhostBook = ghostBook) {}

  /** `day` is the Daily bridge being started, or null for every other kind of stage. */
  start(day: string | null): void {
    this.day = day;
    this.seconds = this.lastGhost = 0;
    this.recorder.reset();
    this.figure.hide();
    this.view = this.referee = null;
    const rival = day && this.book.rivalFor(day);
    if (!rival) return;
    this.view = { rival, state: 'level', gap: 0, moment: '', moments: 0 };
    this.referee = new RaceReferee(rival.track.metres);
    this.distanceAt = new Playhead(rival.track.distance);
    this.xAt = new Playhead(rival.track.x);
    this.squadAt = new Playhead(rival.track.squad);
    this.lastStand = rival.track.seconds - (rival.track.fell ? LAST_STAND_SECONDS : 0);
  }

  /** Call once per simulation step, so the race clock stops whenever the game does. */
  step(dt: number, distance: number, x: number, squad: number, clampX: number): void {
    if (!this.day) return;
    this.seconds += dt;
    this.x = x;
    this.squad = squad;
    this.recorder.sample(this.seconds, distance, x, squad);
    const { view, referee } = this;
    if (!view || !referee) return;

    const { track } = view.rival;
    const stopped = this.seconds >= track.seconds;
    const ghost = this.distanceAt.at(this.seconds);
    const ahead = ghost - distance;
    const event = referee.judge(distance, ghost, stopped);
    view.state = referee.state;
    view.gap = stopped ? track.metres - Math.round(distance) : Math.round(ahead);
    if (event && !(event === 'fell' && view.rival.own && view.state === 'beaten')) {
      view.moment = momentText(event, view.rival);
      view.moments++;
      this.figure.celebrate();
    }
    if (stopped) this.figure.fall(dt, ahead);
    else {
      // The two bridges can be different widths for a moment when one squad reaches a new world first
      const place = Math.max(-clampX, Math.min(clampX, this.xAt.at(this.seconds)));
      this.figure.show(place, ahead, this.squadAt.at(Math.min(this.seconds, this.lastStand)), ghost > this.lastGhost, dt);
    }
    this.lastGhost = ghost;
  }

  /** The run is over: `distance` is the figure going to the leaderboard. */
  finish(distance: number, fell: boolean): void {
    const track = this.day && this.recorder.finish(this.day, this.seconds, distance, this.x, this.squad, fell);
    this.day = null;
    if (track) this.book.finished(track);
  }
}

// ---------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------

export interface Challenge { code: string; track: GhostTrack; name: string | null }

/** Whole links are at most this long, whatever is in them. */
const MAX_LINK = 2000;

/** `page` is this game's own address, so the /v2/ copy shares /v2/ links. `name` must already be public. */
export function challengeUrl(page: string, code: string, name: string | null): string {
  const url = new URL(page);
  url.search = '';
  url.hash = `${name ? `by=${encodeURIComponent(name)}&` : ''}race=${code}`;
  return url.href;
}

/**
 * Finds a challenge in an address or in pasted text. `cleanName` returns the name if it may be shown,
 * and null if not: a refused name still races, as "a friend".
 */
export function readChallenge(text: string, cleanName: (name: string) => string | null): Challenge | null {
  if (text.length > MAX_LINK) return null;
  const found = /#(?:by=([A-Za-z0-9._%-]{1,48})&)?race=([A-Za-z0-9_-]+)/.exec(text);
  if (!found) return null;
  const track = decodeGhost(found[2]);
  if (!track) return null;
  let name: string | null = null;
  try { name = found[1] ? cleanName(decodeURIComponent(found[1])) : null; } catch { /* A broken escape is no name. */ }
  return { code: found[2], track, name };
}
