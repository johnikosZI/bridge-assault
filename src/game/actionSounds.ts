/** One cue per audible action. Cooldowns coalesce hits from the same volley or blast. */
interface ActionCue {
  takes: readonly string[];
  gain: number;
  rate: number;
  cooldown: number;
  foreground?: boolean;
}

export const ACTION_CUES = {
  stoneChip: { takes: ['stone_1', 'stone_2'], gain: .50, rate: 1, cooldown: .10, foreground: true },
  iceChip: { takes: ['ice_chip'], gain: .46, rate: 1.14, cooldown: .11, foreground: true },
  ironHit: { takes: ['metal_1', 'metal_2'], gain: .41, rate: .91, cooldown: .10, foreground: true },
  shieldHit: { takes: ['shield_block'], gain: .47, rate: .81, cooldown: .13 },
  rubbleFall: { takes: ['rubble'], gain: .57, rate: .98, cooldown: .15 },
  ironCrash: { takes: ['shield_block'], gain: .68, rate: .56, cooldown: .15 },
  iceBreak: { takes: ['shatter'], gain: .67, rate: .89, cooldown: .15 },
  swing: { takes: ['swing'], gain: .32, rate: 1.04, cooldown: .18 },
  bodyImpact: { takes: ['body_hit'], gain: .31, rate: 1, cooldown: .12 },
  stride: { takes: ['step_1', 'step_2'], gain: .15, rate: 1.06, cooldown: .18 },
  mechStep: { takes: ['mech_step'], gain: .40, rate: 1, cooldown: .20 },
  droneShot: { takes: ['shot_3'], gain: .19, rate: 1.60, cooldown: .13 },
  cannon: { takes: ['cannon'], gain: .76, rate: .77, cooldown: .20, foreground: true },
  rocket: { takes: ['rocket'], gain: .46, rate: 1.10, cooldown: .18, foreground: true },
  incoming: { takes: ['incoming'], gain: .30, rate: 1, cooldown: .25, foreground: true },
  ricochet: { takes: ['ricochet'], gain: .26, rate: 1.04, cooldown: .20 },
  fuse: { takes: ['sizzle'], gain: .34, rate: 1.27, cooldown: .23 },
  corrosion: { takes: ['sizzle'], gain: .30, rate: .76, cooldown: .55 },
  spirit: { takes: ['summon'], gain: .15, rate: 1.75, cooldown: .22 },
  quake: { takes: ['rubble'], gain: .34, rate: .72, cooldown: .24 },
  coins: { takes: ['coins'], gain: .54, rate: 1, cooldown: .12 },
  equip: { takes: ['ratchet'], gain: .45, rate: 1.85, cooldown: .12 },
} as const satisfies Record<string, ActionCue>;

export type ActionSound = keyof typeof ACTION_CUES;
