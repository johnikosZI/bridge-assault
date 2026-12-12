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
      text: 'Restore up to 3 fallen allies and gain 2 guard.',
    },
  ],
} as const satisfies Record<Hero, readonly (Card & { short: string; seconds: number })[]>;

export const awakenings = {
  mage: {
    name: 'Meteor Shower',
    short: 'Meteors',
    text: 'Starfall rains three extra blasts on enemies in your lane.',
  },
  ranger: {
    name: 'Arrow Storm',
    short: 'Storm',
    text: 'Volley sends additional piercing arrows into nearby lanes.',
  },
  paladin: {
    name: 'Guardian Angel',
    short: 'Angel',
    text: 'Sanctuary summons an angel that recovers two fallen knights.',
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
    text: 'Shots bounce sideways. Pierced enemies launch another bounce.',
  },
  souls: {
    name: 'Necromancy',
    icon: 'party',
    text: 'Every third kill raises a spirit to fight for 9s. Up to five at once.',
  },
} as const;
export type Rune = keyof typeof runes;
export const pairs = [
  ['ice', 'storm'],
  ['flame', 'venom'],
  ['pierce', 'bounce'],
  ['split', 'blast'],
] as const;
export const routes = [
  {
    name: 'Lantern Village',
    icon: 'tower',
    text: 'Break the cages. Rescued villagers join you and shield you at the boss.',
  },
  {
    name: 'The Hollow Vault',
    icon: 'coin',
    text: 'Hunt the treasure goblin for 60g and a hidden door. Beware of mimics.',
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
    text: 'Face the hidden Broodmother for 90g. Break webs to save allies. Eggs hatch into swarms.',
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
  healer: ['Dawnweaver', 'Heals nearby enemies when the amber bar fills.'],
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
  anchor: ['Rune seal', 'Break both seals to stagger a boss. An intact seal releases a blast.'],
  rare: ['Gilded beast', 'Flees after a short charge. Defeat it for 25 gold.'],
} as const;
export type Role = keyof typeof tactics;
export const squads: Role[] = ['healer', 'shield', 'summoner', 'assassin', 'commander', 'mimic'];
export type Segment =
  | 'road'
  | 'village'
  | 'vault'
  | 'ambush'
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
  hunt: 16,
  spider: 32,
  chase: 29,
  siege: 44,
  gauntlet: 61,
  boss: 0,
};
export const names = {
  road: 'The approach',
  village: 'Lantern Village',
  vault: 'The Hollow Vault',
  ambush: 'Crossroads ambush',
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
  rescued = 0;
  secret = false;
  cursed = false;
  distance = 0;
  elapsed = 0;
  private completed = 0;
  private extra = 0;

  readonly stage: number;
  readonly realm: number;
  constructor(stage: number, realm: number, rotation: number) {
    this.stage = stage;
    this.realm = realm;
    this.finale = isFinale(stage);
    this.variant = (rotation + 2 * stage + realm * 3) % 24;
    this.detour = (['trader', 'shrine', 'hunt', 'spider'] as const)[
      (rotation + realm + Math.floor(stage / 3)) % 4
    ];
  }

  get title() {
    return this.segment === 'chase' ? chases[this.realm] : names[this.segment];
  }
  get duration() {
    return lengths[this.segment];
  }
  get stop() {
    return this.secret ? 'spider' : this.detour;
  }
  progress(road: number, seconds: number) {
    const total =
      seconds +
      lengths.village +
      lengths.ambush +
      lengths.chase +
      this.extra +
      (this.finale ? lengths.siege + lengths.gauntlet : 0);
    if (this.segment === 'boss') return 1;
    const choiceAt = seconds + lengths.village + lengths.ambush;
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

  fork() {
    this.prompt = {
      kind: 'fork',
      title: 'A fork in the road',
      caption: 'Choose a path and its rune for this march.',
      options: routes.map((route, i) => ({ ...route, rune: pairs[(this.variant + i + 1) % pairs.length][0] })),
    };
  }

  camp() {
    const first = [...this.runes][0];
    const partner = pairs.find(([r]) => r === first)![1];
    const other = pairs[(this.variant + 3) % pairs.length][1];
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
        { ...detours[this.stop], disabled: this.stop === 'trader' && gold < 30 },
        {
          name: 'Stay on the road',
          icon: 'wind',
          text: 'Keep your gold and continue to ' + chases[this.realm] + '.',
        },
      ],
    };
  }

  choose(index: number, gold: number) {
    const prompt = this.prompt;
    const option = prompt?.options[index];
    if (!prompt || !option || option.disabled) return false;
    if (option.rune) this.runes.add(option.rune);
    if (prompt.kind === 'fork') this.enter(index === 0 ? 'village' : 'vault');
    if (prompt.kind === 'camp') this.offer(gold);
    if (prompt.kind === 'detour') {
      const visit = index === 0 && (this.stop === 'hunt' || this.stop === 'spider') ? this.stop : 'chase';
      if (visit !== 'chase') this.extra = lengths[visit];
      this.cursed = index === 0 && this.stop === 'shrine';
      this.enter(visit);
    }
    return true;
  }
}
