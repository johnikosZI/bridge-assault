import { heroes } from './heroes.ts';
import type { Hero } from './heroes.ts';

export type Slot = 'weapon' | 'armor';
export type Item = { slot: Slot; level: number; style: number };
export type Kit = { hero: Hero; bag: Item[]; weapon: number; armor: number; rotation: number; trained: boolean };
type Shopper = Kit & { gold: number; stars: number[] };
export const itemKey = (item: Item) => item.slot + '-' + item.level + '-' + item.style;
export const sameItem = (a: Item, b: Item) => itemKey(a) === itemKey(b);
export function kit(data: Partial<Kit> | undefined, hero: Hero): Kit {
  const bag: Item[] = [];
  const index = { weapon: -1, armor: -1 };
  if (Array.isArray(data?.bag))
    data.bag.forEach((it, i) => {
      if (
        !it ||
        !['weapon', 'armor'].includes(it.slot) ||
        !Number.isInteger(it.level) ||
        it.level < 1 ||
        it.level > 14 ||
        !Number.isInteger(it.style) ||
        it.style < 0 ||
        it.style > 2
      )
        return;
      if (bag.some((g) => sameItem(g, it))) return;
      if (data[it.slot] === i) index[it.slot] = bag.length;
      bag.push({ slot: it.slot, level: it.level, style: it.style });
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
const families = ['Dawn', 'Grove', 'Frost', 'Cinder', 'Crown'];
const traits = ['of Might', 'of Wind', 'of Balance'];
export const itemName = (hero: Hero, item: Item) =>
  families[Math.min(4, Math.floor((item.level - 1) / 3))] + ' ' + heroes[hero][item.slot] + ' ' + traits[item.style];
export const rarity = (item: Item) => Math.min(3, Math.floor(item.level / 4));
export const cost = (it: Item) => 30 + it.level * 17 + it.style * 4;
export const refund = (it: Item) => Math.floor(cost(it) / 3);
export function bonus(it?: Item) {
  if (!it) return { power: 0, haste: 0, guard: 0 };
  const n = it.level,
    type = it.style;
  return it.slot === 'weapon'
    ? { power: 3 + n * [4, 1, 3][type], haste: n * [0, 3, 1][type], guard: 0 }
    : {
        power: type === 0 ? 2 * n : 0,
        haste: type === 1 ? 2 * n : 0,
        guard: 1 + Math.floor(n / 2) + (type === 2 ? 2 : 0),
      };
}
export function equipped(s: Kit) {
  const w = bonus(s.bag[s.weapon]),
    a = bonus(s.bag[s.armor]);
  return { power: w.power + a.power, haste: w.haste + a.haste, guard: a.guard + (s.hero === 'paladin' ? 2 : 0) };
}
export function equip(s: Kit, i: number) {
  const it = s.bag[i];
  if (!it) return false;
  s[it.slot] = i;
  return true;
}
export function receive(s: Kit, it: Item) {
  if (s.bag.some((g) => sameItem(g, it))) return false;
  s.bag.push(it);
  if (s[it.slot] < 0) equip(s, s.bag.length - 1);
  return true;
}
export function sell(s: Shopper, i: number) {
  const item = s.bag[i];
  if (!item || s[item.slot] === i) return false;
  s.gold += refund(item);
  s.bag.splice(i, 1);
  if (s.weapon > i) s.weapon--;
  if (s.armor > i) s.armor--;
  return true;
}
export function stock(s: Shopper): Item[] {
  const level = 1 + s.stars.filter(Boolean).length;
  const turn = s.rotation;
  return [
    { slot: 'weapon', level, style: turn % 3 },
    { slot: 'armor', level, style: (turn + 1) % 3 },
    { slot: turn % 2 ? 'armor' : 'weapon', level: level + 1, style: (turn + 2) % 3 },
  ];
}
export const refreshPrice = 15;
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
