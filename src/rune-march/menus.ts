import { classes, heroes, type Hero } from './heroes.ts';
import {
  bonus,
  cost,
  equipped,
  itemName,
  rarity,
  refreshPrice,
  refund,
  sameItem,
  stock,
  type Item,
  type Slot,
} from './gear.ts';
import { icon } from './icons.ts';
import type { Save } from './campaign.ts';

export function tile(id: number) {
  return `<i aria-hidden="true" class="tile" style="background-position:${(id % 3) * 50}% ${(Math.floor(id / 3) * 100) / 3}%"></i>`;
}
export const face = (hero: Hero) => tile(classes.indexOf(hero));
export const coins = (n: number) => `<span class="wallet">${icon('coin')}${n}</span>`;
export function classList(profiles: Record<Hero, Save>, active: Hero) {
  return (
    classes
      .map((key) => {
        const h = heroes[key],
          s = profiles[key];
        return `<button class="class-pick ${key === active ? 'selected' : ''}" data-do="choose-${key}">
      ${face(key)}<span><b>${h.hero} · ${h.name}</b>
      <strong>${h.campaign} &nbsp; ${s.stars.filter(Boolean).length}/12</strong>
      <small>${h.attack}</small><small><em>${h.ability}</em> · ${h.spell}</small></span></button>`;
      })
      .join('') + '<p>Each hero keeps their own campaign, gear, forge ranks and gold.</p>'
  );
}
function description(item: Item, compare?: Item) {
  const now = bonus(compare),
    next = bonus(item);
  return (['power', 'haste', 'guard'] as const)
    .map((k) => {
      if (!next[k] && !now[k]) return '';
      const unit = k === 'guard' ? '' : '%';
      const value = next[k] + unit;
      if (!compare) return '+' + value + ' ' + k;
      return `<span class="${next[k] > now[k] ? 'gain' : next[k] < now[k] ? 'loss' : ''}">${now[k]}${unit} → ${value} ${k}</span>`;
    })
    .filter(Boolean)
    .join(' · ');
}
export function itemCard(s: Save, item: Item, actions: string, compare = true) {
  const active = s.bag[s[item.slot]];
  const selected = active && sameItem(active, item);
  const n = classes.indexOf(s.hero) + (item.slot === 'weapon' ? 3 : 6);
  const rank = rarity(item);
  return `<div class="gear-card quality-${rank}">${tile(n)}
    <div><small>Lv. ${item.level} · ${['Fine', 'Rare', 'Epic', 'Legendary'][rank]}${selected ? ' · Equipped' : ''}</small>
    <b>${itemName(s.hero, item)}</b>
    <div class="numbers">${description(item, compare && !selected ? active : undefined)}</div>
    ${actions}</div></div>`;
}
export function vendor(s: Save) {
  return (
    `<div class="trader">${tile(9)}<div><b>Piprik’s caravan</b><small>Better stock after each new victory. New wares after every battle.</small></div>${coins(s.gold)}</div>` +
    stock(s)
      .map((it, i) => {
        const price = cost(it);
        const owned = s.bag.some((g) => sameItem(g, it));
        return itemCard(
          s,
          it,
          owned
            ? '<small>Already owned</small>'
            : `<button class="flat buy" data-do="purchase-${i}" ${price > s.gold ? 'disabled' : ''}>Buy${coins(price)}</button>`,
        );
      })
      .join('') +
    `<div class="actions"><button class="flat" data-do="gear">My gear</button>
    <button class="flat" data-do="refresh" ${s.gold < refreshPrice ? 'disabled' : ''}>Refresh ${coins(refreshPrice)}</button></div>`
  );
}
export function inventory(s: Save, slot: Slot) {
  const hero = heroes[s.hero],
    stats = equipped(s);
  const equippedItem = s.bag[s[slot]];
  const bag = s.bag
    .map((item, i) => ({ item, i }))
    .filter((x) => x.item.slot === slot && x.i !== s[slot])
    .sort((a, b) => b.item.level - a.item.level);
  return `<div class="trader">${face(s.hero)}<div><b>${hero.hero} · ${hero.name}</b>
      <small>+${stats.power}% power · +${stats.haste}% haste<br>${stats.guard} guard per march</small></div>${coins(s.gold)}</div>
    <div class="actions tabs">${(['weapon', 'armor'] as const).map((k) => `<button class="flat" data-do="slot-${k}" aria-pressed="${slot === k}">${k === 'weapon' ? 'Weapon' : 'Armor'} · ${s.bag.filter((g) => g.slot === k).length}</button>`).join('')}</div>
    ${equippedItem ? itemCard(s, equippedItem, '') : '<p>No ' + slot + ' equipped yet.</p>'}
    ${bag.map(({ item, i }) => itemCard(s, item, `<div class="actions"><button class="flat" data-do="equip-${i}">Equip</button><button class="flat" data-do="sell-${i}">Sell ${coins(refund(item))}</button></div>`)).join('')}
    <p>Guard absorbs losses before allies fall. Empty slots equip their first item automatically.</p>
    <button class="hero" data-do="vendor">Visit vendor</button>`;
}
