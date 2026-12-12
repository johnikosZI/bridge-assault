import { isFinale } from './worlds.ts';
import type { Hero } from './heroes.ts';

export type Card = { icon: string; name: string; text: string };
export const techniques = {
  ranger: [
    {
      name: 'Explosive Shot',
      short: 'Blast',
      icon: 'sun',
      seconds: 7,
      text: 'Burst the front target in your lane and scorch nearby enemies.',
    },
    {
      name: 'Freezing Trap',
      short: 'Trap',
      icon: 'snow',
      seconds: 12,
      text: 'Freeze a lane for 4s. Creatures entering the trap stop moving.',
    },
  ],
  mage: [
    {
      name: 'Chain Lightning',
      short: 'Chain',
      icon: 'haste',
      seconds: 7,
      text: 'Strike your lane, then arc to three nearby enemies. Chilled targets take double damage.',
    },
    {
      name: 'Blink',
      short: 'Blink',
      icon: 'wings',
      seconds: 11,
      text: 'Jump to the nearest safe lane and evade attacks for 1.3s.',
    },
  ],
  paladin: [
    {
      name: 'Shield Bash',
      short: 'Bash',
      icon: 'shield',
      seconds: 6,
      text: 'Stun enemies in a wide lane, push them back and gain 1 guard, up to 6.',
    },
    {
      name: 'Divine Heal',
      short: 'Heal',
      icon: 'leaf',
      seconds: 15,
      text: 'Heal up to 3 allies. Healing replenishes 2 guard, capped at starting guard +2. Cast just before a strike to parry and ready a counter.',
    },
  ],
} as const satisfies Record<Hero, readonly (Card & { short: string; seconds: number })[]>;

export const awakenings = {
  mage: {
    name: 'Meteor Shower',
    short: 'Meteors',
    text: 'Starfall rains three extra blasts. Cast on an exposed seal to shatter it and store a comet worth 12% boss health.',
  },
  ranger: {
    name: 'Arrow Storm',
    short: 'Storm',
    text: 'Volley fires extra piercing arrows. Aim at the boss as you cast to pin it in place for the whole volley.',
  },
  paladin: {
    name: 'Guardian Angel',
    short: 'Angel',
    text: 'Sanctuary recovers two knights. Stand in a red attack during the spell to reflect 16% boss health once.',
  },
} as const;
export const runes = {
  ice: { name: 'Hoarfrost', icon: 'snow', text: 'Chill enemies with every shot.' },
  storm: {
    name: 'Stormcaller',
    icon: 'haste',
    text: 'Lightning jumps between enemies. Chill doubles its reach and damage.',
  },
  flame: {
    name: 'Emberheart',
    icon: 'sun',
    text: 'Every fourth volley scorches an area. Poisoned targets erupt.',
  },
  venom: {
    name: 'Adder’s Kiss',
    icon: 'fang',
    text: 'Shots inflict lingering poison. Fire ignites a toxic cloud.',
  },
  split: {
    name: 'Twinsong',
    icon: 'arrows',
    text: 'Fire two extra shots into nearby lanes. Both carry your runes.',
  },
  blast: {
    name: 'Fireworks',
    icon: 'power',
    text: 'Every fourth volley explodes, including both Twinsong shots.',
  },
  pierce: { name: 'Needlepoint', icon: 'arrow', text: 'Shots pierce two more targets behind the first.' },
  bounce: {
    name: 'Ricochet',
    icon: 'orbit',
    text: 'Shots bounce sideways. Shoot from a rail to stun the row.',
  },
  souls: {
    name: 'Necromancy',
    icon: 'party',
    text: 'Every third kill raises a shade for 6s. Aim your shades at enemies.',
  },
} as const;
export type Rune = keyof typeof runes;
export const pairs = [
  ['ice', 'storm'],
  ['flame', 'venom'],
  ['pierce', 'bounce'],
  ['split', 'blast'],
] as const;
// The second rune also binds a deliberate combat action to a distinct payoff.
export const echoes = {
  storm: { name: 'Thunderheart', color: 0x6aeaff, text: 'Cross rail to rail for chain lightning.' },
  venom: { name: 'Nightbloom', color: 0xa4ff47, text: 'Stand still for 1.5s to bloom poison.' },
  bounce: { name: 'Sunbeam', color: 0xffd158, text: 'Rail shots repeat the beam every 6s.' },
  blast: { name: 'Skyfire', color: 0xff8b56, text: 'Fire 3 volleys from centre to rain meteors.' },
  souls: { name: 'Wild Hunt', color: 0xd0acff, text: 'Call three spectral archers.' },
} as const;
export type Echo = keyof typeof echoes;
export const finishingMoves: Record<Echo, string> = {
  storm: 'Cross rails',
  blast: '3 centre volleys',
  bounce: 'Rail shot',
  venom: 'Hold 1.5s',
  souls: 'Interrupt Ruin',
};
export const routes = [
  {
    name: 'Lantern Village',
    icon: 'tower',
    text: 'Free villagers for allies. Their lantern can save a broken diamond at the boss.',
  },
  {
    name: 'The Hollow Vault',
    icon: 'coin',
    text: 'Catch the goblin to open a secret lair and unlock gold caches in the duel.',
  },
];
export const detours = {
  trader: { name: 'Piprik’s camp', icon: 'bag', text: 'Trade 30g from this march for 5 guard and a full star.' },
  shrine: { name: 'Cursed shrine', icon: 'crystal', text: 'Take +65% power. Enemy strikes cost two more allies.' },
  hunt: {
    name: 'Golden trail',
    icon: 'coin',
    text: 'Follow the tracks into a den of rare gilded beasts worth 25g each.',
  },
  spider: {
    name: 'Silkwood Depths',
    icon: 'fang',
    text: 'Defeat the Broodmother in 32s for 90g. Break webs to free allies and eggs to stop swarms.',
  },
} as const;
export type Stop = keyof typeof detours;
export const chases = [
  'Root rush',
  'Avalanche',
  'Lava run',
  'Spore tide',
  'Midnight parade',
  'Riptide',
  'Meteor storm',
  'Shadow flight',
];
export const chaseTips = [
  'Thorns close in from both sides. Follow the open strip.',
  'An avalanche seals two lanes at a time. Track the gaps across the ice.',
  'Fire erupts in sequence. Cross behind the first wave.',
  'Spore beds bloom where you stand. Draw them away from the swarm.',
  'Wind-up blades sweep from one rail to the other and back.',
  'The tide swaps safe banks. Cross as the first surge breaks.',
  'A meteor marks your lane, then echoes where you land.',
  'Shadows copy your path between bursts of twin beams.',
];
export const tactics = {
  healer: ['Dawnweaver', 'Heals nearby enemies if you let her finish casting.'],
  summoner: ['Bell witch', 'Summons bats while her spell goes unchallenged.'],
  shield: ['Ironback', 'Protects enemies directly behind the shield.'],
  assassin: ['Veil stalker', 'Fades into the mist and darts back into your lane.'],
  commander: ['Banner lord', 'Rallies the pack. Their attacks cost two more allies.'],
  mimic: ['Mimic', 'A false chest. Its lid snaps open before it charges.'],
  goblin: ['Treasure goblin', 'Darts between lanes. Defeat it to reveal Silkwood depths.'],
  cage: ['Prison cage', 'Break the lock before the cage passes to free two allies.'],
  spider: ['Broodmother', 'Captures allies behind silken wards. Break the webs and destroy her eggs.'],
  web: ['Silk prison', 'Release the trapped allies before time runs out.'],
  egg: ['Brood egg', 'Hatches a swarm unless destroyed.'],
  anchor: ['Rune seal', 'Break the seals before the timer runs out. Each kingdom has a different pattern.'],
  rare: ['Gilded beast', 'Flees after a short charge. Defeat it for 25 gold.'],
} as const;
export type Role = keyof typeof tactics;
export const squads: Role[] = ['healer', 'shield', 'summoner', 'assassin', 'commander', 'mimic'];
export type Segment =
  | 'road'
  | 'village'
  | 'vault'
  | 'ambush'
  | 'rift'
  | 'hunt'
  | 'spider'
  | 'chase'
  | 'siege'
  | 'gauntlet'
  | 'boss';
export type StopKind = 'fork' | 'camp' | 'detour';
export type Choice = Card & { rune?: Rune; disabled?: boolean };
export type Prompt = { kind: StopKind; title: string; caption: string; options: Choice[] };
export const lengths = {
  road: 0,
  village: 23,
  vault: 23,
  ambush: 23,
  rift: 15.6,
  hunt: 16,
  spider: 32,
  chase: 29,
  siege: 28,
  gauntlet: 28,
  boss: 0,
};
export const names = {
  road: 'The approach',
  village: 'Lantern Village',
  vault: 'The Hollow Vault',
  ambush: 'Crossroads ambush',
  rift: 'Mirror rift',
  hunt: 'Golden trail',
  spider: 'Broodmother',
  siege: 'Siege of the spire',
  gauntlet: 'The last crossing',
  boss: 'Showdown',
};

export class Itinerary {
  segment: Segment = 'road';
  prompt?: Prompt;
  readonly runes = new Set<Rune>();
  readonly finale: boolean;
  readonly variant: number;
  readonly detour: Stop;
  route?: 'village' | 'vault';
  echo?: Echo;
  rescued = 0;
  secret = false;
  cursed = false;
  distance = 0;
  elapsed = 0;
  private completed = 0;
  private extra = 0;

  prologue = false;
  readonly stage: number;
  readonly realm: number;
  constructor(stage: number, realm: number, rotation: number) {
    this.stage = stage;
    this.realm = realm;
    this.finale = isFinale(stage);
    this.variant = (rotation + 2 * stage + realm * 3) % 24;
    this.detour = (['trader', 'shrine', 'hunt'] as const)[(rotation + realm + Math.floor(stage / 3)) % 3];
  }

  get title() {
    return this.segment === 'chase' ? chases[this.realm] : names[this.segment];
  }
  // The last stretch rotates with the kingdom and the road chosen at the fork.
  get finaleRoad(): 'gauntlet' | 'siege' {
    return (this.realm + Number(this.route === 'vault')) % 2 === 0 ? 'gauntlet' : 'siege';
  }
  get duration() {
    if (this.stage >= 4 && this.segment === this.route) return 18;
    return lengths[this.segment];
  }
  get stop() {
    return this.secret ? 'spider' : this.detour;
  }
  progress(road: number, seconds: number) {
    const total =
      seconds +
      (this.stage >= 4 ? 18 : lengths.village) +
      (this.prologue && !this.stage ? 0 : lengths.ambush) +
      (this.prologue ? 0 : lengths.chase) +
      this.extra +
      (this.finale ? lengths[this.finaleRoad] : 0);
    if (this.segment === 'boss') return 1;
    const choiceAt = seconds + (this.stage >= 4 ? 18 : lengths.village) + lengths.ambush;
    const played = seconds * road + this.completed + this.elapsed;
    const base = total - this.extra;
    // Optional detours extend the remaining path without moving the meter backwards.
    return played <= choiceAt
      ? played / base
      : choiceAt / base + ((1 - choiceAt / base) * (played - choiceAt)) / (total - choiceAt);
  }

  enter(segment: Segment) {
    this.completed += this.duration;
    this.elapsed = 0;
    this.segment = segment;
    this.prompt = undefined;
  }

  get roads() {
    const start = (this.variant + Math.floor(this.stage / 4) + 1) % pairs.length;
    return routes.map((route, i) => ({ ...route, rune: pairs[(start + i) % pairs.length][0] }));
  }
  fork() {
    this.prompt = this.roadPrompt;
  }
  get roadPrompt(): Prompt {
    return {
      kind: 'fork',
      title: 'A fork in the road',
      caption: 'Take a rune now. Its road opens at the end of this bridge.',
      options: this.roads,
    };
  }

  camp() {
    const first = [...this.runes][0];
    const partner = pairs.find(([r]) => r === first)![1];
    const other = pairs[(this.variant + Math.floor(this.stage / 4) + 3) % pairs.length][1];
    this.prompt = {
      kind: 'camp',
      title: 'By the fire',
      caption: 'Choose a second rune. Both last until this march ends.',
      options: ([partner, other, 'souls'] as Rune[]).map((rune) => ({ ...runes[rune], rune })),
    };
  }

  offer(gold: number) {
    this.prompt = {
      kind: 'detour',
      title: this.secret ? 'A hidden door' : 'Off the trail',
      caption: 'Optional encounter · ' + gold + 'g carried',
      options: [
        {
          ...detours[this.stop],
          text: detours[this.stop].text + ' Then choose a companion.',
          disabled: this.stop === 'trader' && gold < 30,
        },
        {
          name: 'Stay on the road',
          icon: 'wind',
          text: 'Choose a companion. Risk 4 allies to enchant your drop in a squad mission.',
        },
        {
          name: 'Mirror rift · Shortcut',
          icon: 'hour',
          text: 'Hit 2 gold mirrors to skip the chase and earn 120 XP on victory. Miss twice and lose 1 ◆.',
        },
      ],
    };
  }

  choose(index: number) {
    const prompt = this.prompt;
    const option = prompt?.options[index];
    if (!prompt || !option || option.disabled) return false;
    if (option.rune) this.runes.add(option.rune);
    if (prompt.kind === 'fork') {
      this.route = index === 0 ? 'village' : 'vault';
      this.prompt = undefined;
    }
    if (prompt.kind === 'camp') {
      this.echo = option.rune as Echo;
      this.enter(this.route!);
    }
    if (prompt.kind === 'detour') {
      if (index === 3) {
        this.enter('boss');
        return true;
      }
      const visit =
        index === 2
          ? 'rift'
          : index === 0 && (this.stop === 'hunt' || this.stop === 'spider')
            ? this.stop
            : 'chase';
      if (visit !== 'chase') this.extra = lengths[visit];
      this.cursed = index === 0 && this.stop === 'shrine';
      this.enter(visit);
    }
    return true;
  }
}
