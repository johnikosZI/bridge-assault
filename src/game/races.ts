import { WORLDS } from './levels';
import type { BiomeId, SaveData } from './types';

export type RaceBiome = Exclude<BiomeId, 'frost'>;
export function earnedRaceBonus(save: SaveData, biome: BiomeId): boolean {
  return biome === 'frost' ? save.slalomBest !== undefined : save.raceBest?.[biome] !== undefined;
}
export function canRace(save: SaveData, biome: BiomeId): boolean {
  const firstStage = WORLDS.find(world => world.biome === biome)!.stageIds[0];
  return save.unlockedStage >= firstStage || earnedRaceBonus(save, biome);
}
export interface Race {
  name: string;
  control: string;
  instruction: string;
  par: number;
  color: string;
  sky: string;
  ground: string;
}
export const RACES: Record<RaceBiome, Race> = {
  canyon: {
    name: 'Switchback Express',
    control: 'Switch track',
    instruction: 'Switch between the two tracks to collect gold ore. Dodge rockslides and chain pickups for speed.',
    par: 21,
    color: '#ffcb72',
    sky: '#514052',
    ground: '#b46d46',
  },
  magma: {
    name: 'Furnace Drag',
    control: 'Hold throttle',
    instruction: 'Hold to accelerate. Release over blue vents to dump heat before the engine overheats.',
    par: 23,
    color: '#ff9956',
    sky: '#412e44',
    ground: '#a24938',
  },
  toxic: {
    name: 'Underflow Sprint',
    control: 'Hold to dive',
    instruction:
      'Hold to dive and release to rise. Collect cyan bubbles for speed and dodge the spore mines.',
    par: 25,
    color: '#98edb2',
    sky: '#173e4b',
    ground: '#367763',
  },
  crimson: {
    name: 'Red Banner Derby',
    control: 'Spur',
    instruction: 'Tap as the moving marker crosses the gold band. Chain good beats to spur your mount ahead.',
    par: 22,
    color: '#ffc689',
    sky: '#483249',
    ground: '#94495b',
  },
};
export const COURSE_METERS = 600;
// The last section asks for quicker switches, with occasional runs on the same rail.
export const SWITCHES = [
  [50, 0], [103, 1], [157, 1], [202, 0], [251, 1], [292, 0], [330, 0],
  [368, 1], [401, 0], [437, 1], [470, 1], [503, 0], [533, 1], [563, 0],
] as const;
export const VENT_HALF_METERS = 5;
export const RACE_MARKS = [48, 107, 162, 223, 271, 327, 390, 438, 499, 548];
export function bubbleHeight(i: number): number {
  return [0.25, 0.76, 0.41, 0.82, 0.28][i % 5];
}
export function mineHeight(i: number): number {
  return bubbleHeight(i) > 0.5 ? 0.25 : 0.78;
}

export class RaceRun {
  distance = 0;
  elapsed = 0;
  speed = 21;
  held = false;
  heat = 0.18;
  depth = 0.46;
  track = 0;
  railPosition = 0;
  ore = 0;
  stall = 0;
  boost = 0;
  chain = 0;
  feedback = '';
  feedbackTime = 0;
  private next = 0;
  private lastBeat = -1;

  constructor(readonly biome: RaceBiome) {}
  get rhythm(): number {
    return (this.elapsed / 1.16) % 1;
  }

  private cue(text: string) {
    this.feedback = text;
    this.feedbackTime = 0.85;
  }
  press(): void {
    if (this.held) return;
    this.held = true;
    if (this.biome === 'canyon') this.track = 1 - this.track;
    if (this.biome !== 'crimson') return;
    const beat = Math.floor(this.elapsed / 1.16);
    if (beat === this.lastBeat) return;
    this.lastBeat = beat;
    if (Math.abs(this.rhythm - 0.7) <= 0.16) {
      this.chain = Math.min(5, this.chain + 1);
      this.boost = 1.35;
      this.cue(this.chain > 1 ? 'On beat ×' + this.chain : 'On beat!');
    } else {
      this.chain = 0;
      this.boost = 0;
      this.cue(this.rhythm < 0.54 ? 'Too early' : 'Too late');
    }
  }

  step(dt: number): void {
    this.elapsed += dt;
    this.feedbackTime -= dt;
    this.boost = Math.max(0, this.boost - dt);
    this.stall = Math.max(0, this.stall - dt);
    const change = Math.min(dt * 4, Math.abs(this.track - this.railPosition));
    this.railPosition += Math.sign(this.track - this.railPosition) * change;
    const mark = this.biome === 'canyon' ? SWITCHES[this.next]?.[0] : RACE_MARKS[this.next];
    let target = 21;
    if (this.biome === 'magma') {
      if (this.stall > 0) this.heat = Math.max(0, this.heat - dt * 0.47);
      else {
        this.heat = Math.max(0, this.heat + dt * (this.held ? 0.22 : -0.2));
        if (this.heat >= 1) {
          this.heat = 1;
          this.stall = 1.8;
          this.cue('Overheated!');
        }
      }
      target = this.held ? 34 : 19;
    } else if (this.biome === 'toxic') {
      this.depth = Math.max(0.1, Math.min(0.9, this.depth + (this.held ? 0.76 : -0.62) * dt));
    } else if (this.biome === 'crimson') {
      target = 20 + (this.boost > 0 ? 6 + this.chain * 1.35 : 0);
    }
    if (this.biome !== 'crimson' && this.boost > 0) target += this.biome === 'canyon' ? 6 + this.chain * 1.7 : 10;
    if (this.stall > 0) target = 10;
    this.speed += (target - this.speed) * (1 - Math.exp(-dt * 4));
    const advance = this.speed * dt;
    if (this.distance + advance >= COURSE_METERS) {
      this.elapsed -= (this.distance + advance - COURSE_METERS) / this.speed;
      this.distance = COURSE_METERS;
      return;
    }
    const previousDistance = this.distance;
    this.distance += advance;
    if (mark === undefined) return;
    if (this.biome === 'magma') {
      if (this.distance < mark - VENT_HALF_METERS) return;
      if (!this.held && !this.stall && previousDistance <= mark + VENT_HALF_METERS) {
        this.heat = Math.max(0, this.heat - 0.4);
        this.boost = 0.65;
        this.cue('Vent cooled!');
        this.next++;
      } else if (this.distance > mark + VENT_HALF_METERS) {
        this.next++;
      }
      return;
    }
    if (this.distance < mark) return;
    if (this.biome === 'canyon') {
      // Commit to the ore rail before the cart reaches the junction.
      if (Math.abs(this.railPosition - SWITCHES[this.next][1]) <= 0.3) {
        this.ore++;
        this.chain = Math.min(5, this.chain + 1);
        this.boost = 1.6;
        this.cue(this.chain === 1 ? 'Ore collected!' : 'Ore streak ×' + this.chain);
      } else {
        this.chain = this.boost = 0;
        this.stall = 0.9;
        this.cue('Rockslide!');
      }
    } else if (this.biome === 'toxic') {
      if (Math.abs(this.depth - bubbleHeight(this.next)) < 0.19) {
        this.boost = 1.7;
        this.cue('Bubble boost!');
      } else if (Math.abs(this.depth - mineHeight(this.next)) < 0.19) {
        this.stall = 1.2;
        this.cue('Spore hit!');
      }
    }
    this.next++;
  }
}
