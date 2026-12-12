import { stageCount } from './worlds.ts';
import { classes, type Hero } from './heroes.ts';

// Keep the original 'armor' key for existing chest pieces and equipment indices.
export const slots = ['head', 'shoulders', 'armor', 'hands', 'neck', 'legs', 'boots', 'weapon'] as const;
export type Slot = (typeof slots)[number];
export const labels: Record<Slot, string> = {
  head: 'Head',
  shoulders: 'Shoulders',
  armor: 'Chest',
  hands: 'Hands',
  neck: 'Neck',
  legs: 'Legs',
  boots: 'Feet',
  weapon: 'Weapon',
};
export type Item = {
  slot: Slot;
  level: number;
  style: number;
  // Choice of power is mutable like wearing the item. It is not identity.
  alternate?: boolean;
  enchanted?: boolean;
  crowned?: boolean;
  marks?: number;
};
export type Kit = Record<Slot, number> & { hero: Hero; bag: Item[]; rotation: number; trained: boolean };
type Shopper = Kit & { gold: number; stars: number[] };
// Keep marks distinct from the level. Both rewards matter at the level cap
// and on the accessory plateaus, even for players with both prizes.
export function marks(it: Item) {
  return it.marks === 1 || it.marks === 2 ? it.marks : 0;
}
export const itemKey = (item: Item) =>
  item.slot +
  '-' +
  item.level +
  '-' +
  item.style +
  (item.crowned === true ? '-crown' : '') +
  (item.enchanted === true ? '-star' : '') +
  (marks(item) ? '-mark' + marks(item) : '');
export const sameItem = (a: Item, b: Item) => itemKey(a) === itemKey(b);
export function kit(data: Partial<Kit> | undefined, hero: Hero): Kit {
  const bag: Item[] = [];
  const index = Object.fromEntries(slots.map((slot) => [slot, -1])) as Record<Slot, number>;
  if (Array.isArray(data?.bag))
    data.bag.forEach((it, i) => {
      if (
        !it ||
        !slots.includes(it.slot) ||
        !Number.isInteger(it.level) ||
        it.level < 1 ||
        it.level > stageCount + 2 ||
        !Number.isInteger(it.style) ||
        it.style < 0 ||
        it.style > 2
      )
        return;
      let position = bag.findIndex((g) => sameItem(g, it));
      if (position < 0)
        position =
          bag.push({
            slot: it.slot,
            level: it.level,
            style: it.style,
            ...(it.alternate === true && rarity(it) === 3 ? { alternate: true } : {}),
            ...(it.crowned === true ? { crowned: true } : {}),
            ...(it.enchanted === true ? { enchanted: true } : {}),
            ...(marks(it) ? { marks: marks(it) } : {}),
          }) - 1;
      if (data[it.slot] === i) index[it.slot] = position;
    });
  const rotation = data?.rotation ?? 0;
  return {
    hero,
    bag,
    ...index,
    rotation: Number.isSafeInteger(rotation) && rotation >= 0 ? rotation : 0,
    trained: data?.trained === true,
  };
}
const families = [
  'Dawn',
  'Grove',
  'Frost',
  'Cinder',
  'Crown',
  'Bloom',
  'Brass',
  'Coral',
  'Tide',
  'Astral',
  'Umbral',
  'Eclipse',
];
const traits = ['of Might', 'of Wind', 'of Balance'];
const names: Record<Slot, string[]> = {
  head: ['Hood', 'Cowl', 'Greathelm'],
  shoulders: ['Amice', 'Leafguards', 'Pauldrons'],
  armor: ['Mantle', 'Leathers', 'Plate'],
  hands: ['Gloves', 'Grips', 'Gauntlets'],
  neck: ['Focus', 'Pendant', 'Sunstone'],
  legs: ['Leggings', 'Breeches', 'Legplates'],
  boots: ['Slippers', 'Treads', 'Sabatons'],
  weapon: ['Staff', 'Longbow', 'Maul'],
};
export function itemName(hero: Hero, item: Item) {
  const effect = legend(item);
  if (effect) {
    if (item.alternate || item.slot === 'head') return effect.name;
    if (item.slot === 'neck') return 'Hourglass Pendant';
    if (item.slot === 'boots') return 'Boots of the Phoenix';
    if (item.slot === 'weapon') return ['Staff', 'Bow', 'Maul'][classes.indexOf(hero)] + ' of the Banshee';
    return effect.name + ' ' + names[item.slot][classes.indexOf(hero)];
  }
  return (
    families[Math.min(families.length - 1, Math.floor((item.level - 1) / 3))] +
    ' ' +
    names[item.slot][classes.indexOf(hero)] +
    ' ' +
    traits[item.style]
  );
}
export const rarity = (item: Item) => Math.min(3, Math.floor(item.level / 4));
export const cost = (it: Item) => 420 + it.level * 25 + it.style * 10;
export const refund = (it: Item) => Math.floor(cost(it) / 5);
export const statKeys = ['power', 'haste', 'guard', 'allies', 'move', 'charge'] as const;
export type Stat = (typeof statKeys)[number];
export function bonus(it?: Item) {
  const stats = { power: 0, haste: 0, guard: 0, allies: 0, move: 0, charge: 0 };
  if (!it) return stats;
  const n = it.level,
    type = it.style;
  // Higher tiers keep their offensive scaling. Guard grows more slowly
  // beyond the original item cap so a late hazard can still cost allies.
  const defense = n <= 14 ? n : 14 + (n - 14) * 0.35;
  if (it.slot === 'weapon') {
    stats.power = 3 + n * [4, 1, 3][type];
    stats.haste = n * [0, 3, 1][type];
  } else if (it.slot === 'armor') {
    stats.power = type === 0 ? 2 * n : 0;
    stats.haste = type === 1 ? 2 * n : 0;
    stats.guard = 1 + Math.floor(defense / 2) + (type === 2 ? 2 : 0);
  } else {
    // Accessories have a slot specialty and a smaller bonus from the item trait.
    const rank = Math.ceil(n / 4);
    if (it.slot === 'head') stats.allies = n >= 9 ? 2 : 1;
    if (it.slot === 'neck') stats.charge = 8 + 2 * n;
    if (it.slot === 'shoulders') stats.guard = Math.ceil(defense / 5);
    if (it.slot === 'hands') stats.haste = 2 + Math.ceil(n / 2);
    if (it.slot === 'legs') stats.power = 2 + Math.ceil(n / 2);
    if (it.slot === 'boots') stats.move = 6 + n;
    if (type === 0) stats.power += rank * 2;
    if (type === 1) stats.haste += rank * 2;
    if (type === 2) stats.charge += rank * 2;
  }
  stats.power += marks(it) * 3;
  if (it.crowned) {
    stats.haste += 3;
    stats.charge += 3;
  }
  if (it.enchanted) {
    stats.haste += 2;
    stats.move += 2;
  }
  return stats;
}
export function equipped(s: Kit, preview?: Item) {
  const stats = bonus();
  if (s.hero === 'paladin') stats.guard = 2;
  for (const slot of slots) {
    const item = preview?.slot === slot ? preview : s.bag[s[slot]];
    if (!item) continue;
    const values = bonus(item);
    for (const k of statKeys) stats[k] += values[k];
  }
  return stats;
}
export function equip(s: Kit, i: number) {
  const it = s.bag[i];
  if (!it) return false;
  s[it.slot] = i;
  return true;
}
export function unequip(s: Kit, slot: Slot) {
  s[slot] = -1;
}
export function receive(s: Kit, it: Item) {
  if (s.bag.some((g) => sameItem(g, it))) return false;
  s.bag.push(it);
  return true;
}
export function sell(s: Shopper, i: number) {
  const item = s.bag[i];
  if (!item || s[item.slot] === i) return false;
  s.gold += refund(item);
  s.bag.splice(i, 1);
  for (const slot of slots) if (s[slot] > i) s[slot]--;
  return true;
}
// Each campaign awards all eight slots in the first eight victories.
const drops: Slot[] = ['armor', 'boots', 'shoulders', 'head', 'weapon', 'hands', 'neck', 'legs'];
export const dropSlot = (stage: number) => drops[stage % drops.length];
const wares: Slot[] = ['weapon', 'armor', 'head', 'hands', 'boots', 'shoulders', 'neck', 'legs'];
export function stock(s: Shopper): Item[] {
  const level = 1 + s.stars.filter(Boolean).length;
  const turn = s.rotation;
  return [0, 1, 2].map((i) => ({
    slot: wares[(turn * 3 + i) % wares.length],
    level: level + Number(i === 2),
    style: (turn + i) % 3,
  }));
}
export const refreshPrice = 75;
export function refresh(s: Shopper) {
  if (s.gold < refreshPrice) return false;
  s.gold -= refreshPrice;
  s.rotation++;
  return true;
}
export function purchase(s: Shopper, i: number) {
  const it = stock(s)[i];
  if (!it || s.gold < cost(it) || !receive(s, it)) return false;
  s.gold -= cost(it);
  return true;
}

export type BagFilter = Slot | 'all';
export const bagSorts = { newest: 'Newest', level: 'Level', slot: 'Slot' };
export type BagSort = keyof typeof bagSorts;
export type BagView = { filter: BagFilter; sort: BagSort; page: number; selected?: number };
export const bagPageSize = 15;
export type BagPage = ReturnType<typeof bagPage>;

// Sort and page references only. Save files and equipped slots use the original indices.
export function bagPage(s: Kit, view: BagView, compact = false) {
  const counts = Object.fromEntries(['all', ...slots].map((k) => [k, 0])) as Record<BagFilter, number>;
  const indices: number[] = [];
  s.bag.forEach(({ slot }, i) => {
    if (s[slot] === i) return;
    counts.all++;
    counts[slot]++;
    if (view.filter === 'all' || view.filter === slot) indices.push(i);
  });
  indices.sort((a, b) => {
    const first = s.bag[a],
      second = s.bag[b];
    if (view.sort === 'slot' && first.slot !== second.slot)
      return slots.indexOf(first.slot) - slots.indexOf(second.slot);
    if (view.sort !== 'newest' && first.level !== second.level) return second.level - first.level;
    return b - a;
  });
  const capacity = compact || indices.length <= 10 ? 10 : bagPageSize;
  const pages = Math.max(1, Math.ceil(indices.length / capacity));
  const position = indices.indexOf(view.selected ?? -1);
  const page = position >= 0 ? Math.floor(position / capacity) : Math.min(pages - 1, Math.max(0, view.page));
  const items = indices.slice(page * capacity, (page + 1) * capacity);
  const slot = s.bag[view.selected ?? -1]?.slot;
  const worn = slot && s[slot] === view.selected && (view.filter === 'all' || view.filter === slot);
  const selected = position >= 0 || worn ? view.selected : items[0];
  return { ...view, counts, items, capacity, page, pages, selected };
}

// Derived from existing items so a returning hero keeps every original gear index.
export const legends = {
  weapon: { name: 'Banshee', icon: 'wings', text: 'Every fifth kill summons a spectral archer for 10s.' },
  neck: {
    name: 'Hourglass',
    icon: 'hour',
    text: 'Once per march, a fatal hit rewinds your party, guard and position by 3s.',
  },
  boots: { name: 'Phoenix', icon: 'sun', text: 'Moving leaves a burning trail across the road.' },
  head: { name: 'Crown of the Dead', icon: 'party', text: 'Fallen allies return as skeletons for 9s.' },
  armor: { name: 'Hearthplate', icon: 'shield', text: 'Each full pack cleared restores 1 guard.' },
  shoulders: {
    name: 'Stormcall',
    icon: 'storm',
    text: 'An unprotected boss dodge calls lightning down on the boss.',
  },
  hands: { name: 'Quickweave', icon: 'haste', text: 'Interrupts take 2s off both technique cooldowns.' },
  legs: { name: 'Windstride', icon: 'wind', text: 'Every clear barricade fills 15 star charge.' },
} as const;
export const alternates = {
  weapon: { name: 'Thunderstride', icon: 'storm', text: 'Swap rails for 2s of +60% volley damage.' },
  head: {
    name: 'Marshal’s Crown',
    icon: 'banner',
    text: 'Reserve costs 4 allies. Flanks deal up to 23% instead of 16%.',
  },
  armor: { name: 'Briarheart', icon: 'shield', text: 'Let guard take a red hit to retaliate for 8% boss health.' },
  shoulders: { name: 'Gale Mantle', icon: 'wind', text: 'Perfect dodges reset both techniques.' },
  hands: { name: 'Sun Grips', icon: 'sun', text: 'Class counters fill your star.' },
  neck: { name: 'Warden’s Bell', icon: 'party', text: 'A star brings up to 4 lost allies back.' },
  boots: {
    name: 'Anchor Boots',
    icon: 'target',
    text: 'Hold still for 1s to gain +40% volley damage until you move.',
  },
  legs: { name: 'Icewalker', icon: 'snow', text: 'A clear barricade gives 8s of frost shots.' },
} as const;
export function changePower(item?: Item) {
  if (!item || !legend(item)) return false;
  if (item.alternate) delete item.alternate;
  else item.alternate = true;
  return true;
}
export function legend(item?: Item) {
  return item && rarity(item) === 3 ? (item.alternate ? alternates : legends)[item.slot] : undefined;
}
