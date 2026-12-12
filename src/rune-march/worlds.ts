import type { Chapter, Hero } from './heroes.ts';

// IDs are shared by the landscape, creature meshes, battle rules and atlas.
// The first three journeys take different routes through the same kingdoms.
export const worlds = [
  {
    name: 'Amber Vale',
    enemy: 'Spriggans',
    boss: 'Old King Bramble',
    tint: '#9af56f',
    field: 'Acorn guards zigzag between the roots.',
    rune: 'Heartwood',
    boon: 'Three forest allies join your march.',
    duel: 'Bramble fences off both rails. Break his seed pod to drop the shield.',
  },
  {
    name: 'Frostwild',
    enemy: 'Aurora wisps',
    boss: 'Tusk of Winter',
    tint: '#87eafa',
    field: 'Wisps skate in wide arcs across the ice.',
    rune: 'Rimeglass',
    boon: 'Freeze your shots and gain two guard.',
    duel: 'Dodge the mammoth’s charge, then cut across the avalanche.',
  },
  {
    name: 'The Cinderlands',
    enemy: 'Coalhoppers',
    boss: 'The Three Hungers',
    tint: '#ff9c58',
    field: 'Magma toads bound forward in short lunges.',
    rune: 'Wildfire',
    boon: 'Gain four guard and double your damage for six seconds.',
    duel: 'Each head spits fire in turn. The third breath cuts off both edges.',
  },
  {
    name: 'Gloam Garden',
    enemy: 'Puffcaps',
    boss: 'Duchess Flytrap',
    tint: '#ea9fff',
    field: 'Defeated puffcaps split into a pair of tiny spores.',
    rune: 'Bloom',
    boon: 'Grow a new ally every second for five seconds.',
    duel: 'Destroy the bud before the Duchess eats it to restore health.',
  },
  {
    name: 'Clockwork Carnival',
    enemy: 'Wind-up jesters',
    boss: 'Jack O’Clock',
    tint: '#ffce62',
    field: 'Toys wind up, pause, then rush you all at once.',
    rune: 'Stolen time',
    boon: 'Freeze the creatures in their tracks for four seconds.',
    duel: 'Follow the pendulum. Jack swaps sides behind a clockwork shield.',
  },
  {
    name: 'Sunken Sky',
    enemy: 'Bell jellies',
    boss: 'Admiral Ink',
    tint: '#53efde',
    field: 'Schools of jellyfish drift sideways with the tide.',
    rune: 'Pearl shell',
    boon: 'Absorb the next six losses with a bubble of guard.',
    duel: 'Slip between the tentacles and shatter the pearl protecting the Admiral.',
  },
  {
    name: 'Moonfall',
    enemy: 'Comet moths',
    boss: 'The Lunar Owl',
    tint: '#bcadff',
    field: 'Moths spiral into tight clusters as they approach.',
    rune: 'Star engine',
    boon: 'Fill your class ability and double your fire rate for five seconds.',
    duel: 'Bait a falling star to one side, then duck the returning meteor shower.',
  },
  {
    name: 'The Last Eclipse',
    enemy: 'Afterimages',
    boss: 'The Unblinking Sun',
    tint: '#ff968b',
    field: 'Phantoms turn to chase you as they draw near.',
    rune: 'Second sun',
    boon: 'Six seconds of blazing double damage and icy shots.',
    duel: 'Break the eye, escape its closing rays and outlast the final shadow swarm.',
  },
] as const;

export const trialLimit = 40;
export const crownLives = 3;
export const perWorld = 4;
export const stageCount = worlds.length * perWorld;
export const isFinale = (stage: number) => stage >= 0 && stage % perWorld === perWorld - 1;

// Every class follows a separate story through the second half. Each quartet
// has a warm-up, an ambush, a swarm and a showdown with the world's guardian.
// n = local creatures, N = swarm, k = realm crystal & escorts.
type Leg = [string, string, string];
const trails: Record<Hero, Leg[]> = {
  mage: [
    ['Glowcap Ferry', 'Bog Lantern', 'anrbvkHswpGn'],
    ['Spore Choir', 'The Choirmistress', 'bGknvpaNrtwB'],
    ['Violet Ruins', 'Prince Morel', 'pnBksHrvNGab'],
    ['Garden Party', '', 'akNrvhgsnBtpw'],
    ['Spring Street', 'Keymaster', 'bgnpakvHrsNB'],
    ['House of Mirrors', 'Sister Silver', 'aBrnkvGsHcNt'],
    ['The Big Top', 'Baron Brass', 'pknBatNsvGHrb'],
    ['Eleventh Hour', '', 'bnHgkrvNpsBaw'],
    ['Salt in the Sky', 'The Shipwright', 'anrkGvpBsthNc'],
    ['Gullspire', 'Keelbreaker', 'pnksHargBvNwb'],
    ['The Deep Above', 'Captain Foam', 'bGrkvnHapNsGt'],
    ['Cloud Armada', '', 'anHkrsBvpGtwNa'],
    ['Broken Orbit', 'Meteor Knight', 'bnrHkBavNswGp'],
    ['Dusk Telescope', 'The Astrologer', 'pBvktnGsrNabH'],
    ['Star Orchard', 'Shard Shepherd', 'aNpkGswvHnrBbt'],
    ['Owl Observatory', '', 'bHnrkGatvNswBp'],
    ['Fade to Black', 'Mirror Regent', 'pnBksHarGtNvbw'],
    ['The Empty Crown', 'The Red Widow', 'aHkvrnNpsGbwBt'],
    ['The Ninth Eye', 'The Last Shadow', 'bNrvpksGtnBaHcw'],
    ['Daybreak', '', 'ankHNrsGpvtBkaN'],
  ],
  ranger: [
    ['Mossfoot Trail', 'The Green Lantern', 'pnragkvsBHNb'],
    ['Whisper Wells', 'Lady Lichen', 'bBvksnarGpNt'],
    ['Feral Orchard', 'The Poacher', 'anrkNpgvHtBws'],
    ['The Fang Rose', '', 'bgnapNskHvrBt'],
    ['Tin Tracks', 'Toy General', 'pnvBkrGsNatb'],
    ['False Faces', 'Painted Smile', 'anGsrkpvBNth'],
    ['Rattletrap', 'The Barker', 'bBkrvHNpnwGat'],
    ['Center Ring', '', 'pnkGsvHarNtbB'],
    ['Sky Reef', 'Great White Gull', 'brnGaksvHBNtp'],
    ['Sailfin Run', 'Lady Shoal', 'ankBvGsprNHbt'],
    ['Storm Net', 'Prince of Eels', 'pnHrbasNkvwGBt'],
    ['Whale Road', '', 'bGNsvknrHpBaw'],
    ['Lunar Tracks', 'The Surveyor', 'ankpBrtGsvNHb'],
    ['Featherless', 'Pale Talon', 'pnraHskvBGNtb'],
    ['Comet Tail', 'Moth Queen', 'bBkvNrntGsHapw'],
    ['Moon Hunt', '', 'aNHkpnsvGtBbrc'],
    ['Shadow Pack', 'Ebon Antler', 'bknrHvsBptGNaw'],
    ['Trail of Teeth', 'The Fang King', 'pnkBvGsNtHabrw'],
    ['The Hollow Nest', 'Nestbreaker', 'anrBksHpGtwNvbB'],
    ['Last Sunrise', '', 'bNksnGHpvrBktNa'],
  ],
  paladin: [
    ['Lantern Marsh', 'Mire Captain', 'bnHrkavpsGtN'],
    ['Rotwood', 'Sourheart', 'phnGkrsBvaNt'],
    ['Spore Bell', 'Warden Mold', 'aNvkHpsngBrwt'],
    ['The Living Altar', '', 'pnrkHavNsBtbG'],
    ['Gear Chapel', 'The Bellringer', 'anHvpkrsGNtB'],
    ['Fool’s Court', 'Sir Marotte', 'pBnkGavrNshb'],
    ['Brass Parade', 'Drum Major', 'bnrkvHsGapNBt'],
    ['Strike Twelve', '', 'aHknrBvsGpNtb'],
    ['Sinking Towers', 'Spire Keeper', 'pnvrkgBsNaHbt'],
    ['Pearl Procession', 'Coral Lord', 'bNkrHvasGtpBn'],
    ['The Sea Bell', 'The Undertow', 'ankHGpvsrNtBba'],
    ['Beacon Reef', '', 'pHnrkNsanBvGt'],
    ['Silent Calendar', 'Eon Warden', 'aHnkrsvNtGpbB'],
    ['Gravity Well', 'Lady Zenith', 'bGkHarnpvNswB'],
    ['Astral Forge', 'Sky Hammer', 'pnrkBaHsvGtNwb'],
    ['Silver Vigil', '', 'ankHprNsBGvbtG'],
    ['A Dark Oath', 'Oathbreaker', 'bnkGvtHsrNpBaw'],
    ['Black Cathedral', 'Prior of Dusk', 'pHnksavGBNrbtw'],
    ['The Vanishing', 'Shade of Borin', 'anrHkpBsvNtGbwH'],
    ['Everlight', '', 'pknrHNsBvGatkNw'],
  ],
};

export function extendRoute(hero: Hero, base: readonly Chapter[], order: readonly number[]): Chapter[] {
  const extra = trails[hero].map(
    ([name, boss, waves], i): Chapter => ({
      name,
      boss,
      waves,
      form: (['titan', 'drake', 'seer'] as const)[(i + (hero === 'mage' ? 0 : hero === 'ranger' ? 1 : 2)) % 3],
    }),
  );
  return [...base, ...extra].map((chapter, i) => {
    const world = worlds[order[Math.floor(i / perWorld)]];
    // Keep original gate, barricade and vault timings on the first 12 roads.
    // The first bat chase on Snowtracks also keeps its original timing.
    const waves = i < base.length ? chapter.waves.replace(/[hgHG]/, i % 4 < 2 ? 'n' : 'N') : chapter.waves;
    return isFinale(i) ? { ...chapter, waves, form: 'sovereign', boss: world.boss } : { ...chapter, waves };
  });
}
