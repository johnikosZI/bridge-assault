import { classes, heroes, type Hero } from './heroes.ts';
import {
  bonus,
  cost,
  labels,
  slots,
  statKeys,
  type Stat,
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
import { startingStats, type Save } from './campaign.ts';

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
const statLabels: Record<Stat, string> = {
  power: 'Power',
  haste: 'Haste',
  guard: 'Guard',
  allies: 'Allies',
  move: 'Move speed',
  charge: 'Star charge',
};
const format = (k: Stat, n: number) => n + (k === 'guard' || k === 'allies' ? '' : '%');
function description(item: Item) {
  const stats = bonus(item);
  return statKeys
    .filter((k) => stats[k])
    .map(
      (k) =>
        '+' + format(k, stats[k]) + ' ' + (k === 'allies' && stats[k] === 1 ? 'ally' : statLabels[k].toLowerCase()),
    )
    .join(' · ');
}
function relic(hero: Hero, slot: Slot) {
  const col = classes.indexOf(hero);
  if (slot === 'weapon' || slot === 'armor') return tile(col + (slot === 'weapon' ? 3 : 6));
  const row = { head: 0, shoulders: 1, hands: 2, legs: 0, boots: 1, neck: 2 }[slot];
  const atlas = slot === 'legs' || slot === 'boots' || slot === 'neck' ? 'lower' : 'upper';
  return `<i aria-hidden="true" class="tile ${atlas}" style="background-position:${col * 50}% ${row * 50}%"></i>`;
}
function itemCard(s: Save, item: Item, state: string, action?: string) {
  const rank = rarity(item);
  const tag = action ? 'button' : 'div';
  return `<${tag} class="gear-card quality-${rank} trait-${item.style}" ${action ? 'data-do="' + action + '"' : ''}>
    ${relic(s.hero, item.slot)}
    <div><small>${state} · ${labels[item.slot]} · Lv. ${item.level} ${['Fine', 'Rare', 'Epic', 'Legendary'][rank]}</small>
    <b>${itemName(s.hero, item)}</b>
    <div class="numbers">${description(item)}</div></div>${action ? '<span class="inspect" aria-hidden="true">›</span>' : ''}</${tag}>`;
}

export function reward(s: Save, item: Item) {
  const i = s.bag.findIndex((g) => sameItem(g, item));
  return itemCard(
    s,
    item,
    i < 0 ? 'Sold' : s[item.slot] === i ? 'Equipped' : 'In bag',
    i < 0 ? undefined : 'review-' + i,
  );
}
function compare(s: Save, item: Item) {
  const current = startingStats(s),
    next = startingStats(s, item);
  const rows = statKeys
    .filter((k) => next[k] !== current[k])
    .map(
      (k) =>
        `<tr><th>${statLabels[k]}</th><td>${format(k, current[k])}</td><td class="${next[k] > current[k] ? 'gain' : 'loss'}">${format(k, next[k])}</td></tr>`,
    )
    .join('');
  if (!rows) return '<p>Same starting stats.</p>';
  return `<table class="compare"><thead><tr><th>Next march</th><th>Now</th><th>If equipped</th></tr></thead><tbody>${rows}</tbody></table>`;
}
export function vendor(s: Save) {
  return (
    `<div class="trader">${tile(9)}<div><b>Piprik’s caravan</b><small>New stock after each battle. Clear new stages for better gear. Purchases go to your bag.</small></div>${coins(s.gold)}</div>` +
    stock(s)
      .map((it, i) => {
        const price = cost(it);
        const owned = s.bag.findIndex((g) => sameItem(g, it));
        if (owned >= 0) return reward(s, it);
        return `<section class="offer">${itemCard(s, it, 'For sale')}
          <div class="actions"><button class="flat" data-do="compare-${i}">Compare</button>
          <button class="flat" data-do="purchase-${i}" ${price > s.gold ? 'disabled' : ''}>Buy ${coins(price)}</button></div></section>`;
      })
      .join('') +
    `<div class="actions"><button class="flat" data-do="gear">Character</button>
    <button class="flat" data-do="refresh" ${s.gold < refreshPrice ? 'disabled' : ''}>Refresh ${coins(refreshPrice)}</button></div>`
  );
}
function wearing(s: Save, slot: Slot) {
  const item = s.bag[s[slot]];
  return item ? itemCard(s, item, 'Equipped') : `<p>This slot is empty.</p>`;
}
export function offer(s: Save, i: number) {
  const item = stock(s)[i],
    price = cost(item);
  return `<div class="sub">Your gold ${coins(s.gold)}</div>${wearing(s, item.slot)}${itemCard(s, item, 'For sale')}
    ${compare(s, item)}<p>Buying adds this item to your bag.</p>
    <div class="actions"><button class="flat" data-do="vendor">Back</button>
    <button class="flat" data-do="purchase-${i}" ${price > s.gold ? 'disabled' : ''}>Buy ${coins(price)}</button></div>`;
}

export function character(s: Save, notice = '') {
  const h = heroes[s.hero],
    stats = startingStats(s);
  const slotButtons = slots
    .map((slot) => {
      const item = s.bag[s[slot]];
      const count = s.bag.filter((g) => g.slot === slot).length - Number(!!item);
      return `<button data-do="slot-${slot}" class="slot ${item ? 'quality-' + rarity(item) : 'vacant'}">
      <span>${relic(s.hero, slot)}${count ? '<b aria-label="' + count + ' in bag">' + count + '</b>' : ''}
      ${item ? '<em>Lv. ' + item.level + '</em>' : '<em>Empty</em>'}</span>${labels[slot]}</button>`;
    })
    .join('');
  return `<div class="sub identity"><b>${h.hero} · ${h.name}</b>${coins(s.gold)}</div>
    <div class="paperdoll"><div class="figure" style="background-position:${classes.indexOf(s.hero) * 50}% center"></div>${slotButtons}</div>
    <p class="slot-hint" role="status">${notice || 'Tap a slot to equip. Gold badges count spares.'}</p>
    <h3>Starting stats</h3><div class="attributes">${statKeys.map((k) => `<div><strong>${format(k, stats[k])}</strong>${statLabels[k]}</div>`).join('')}</div>
    <div class="actions"><button class="flat" data-do="forge">Forge</button><button class="flat" data-do="vendor">Vendor</button></div>`;
}
export function inventory(s: Save, slot: Slot, focus?: number) {
  const bag = s.bag
    .map((item, i) => ({ item, i }))
    .filter((x) => x.item.slot === slot && x.i !== s[slot])
    .sort((a, b) => b.item.level - a.item.level);
  const active = bag.find((g) => g.i === focus) ?? bag[0];
  return `<div class="sub"><button class="flat" data-do="gear">‹ Character</button>${coins(s.gold)}</div>
    ${wearing(s, slot)}
    ${s[slot] >= 0 ? '<button class="take-off" data-do="unequip-' + slot + '">Unequip</button>' : ''}
    ${
      active
        ? `
    ${itemCard(s, active.item, 'In bag')}
    ${compare(s, active.item)}
    <button class="hero" data-do="equip-${active.i}">Equip · Free</button>
    <button class="take-off" data-do="confirm-${active.i}">Sell for ${coins(refund(active.item))}</button>`
        : '<p>No spare items for this slot. Find gear in treasure chests, defeat a boss, or visit the vendor.</p><button class="hero" data-do="vendor">Visit vendor</button>'
    }
    ${
      bag.length > 1
        ? '<h3>Also in your bag</h3>' +
          bag
            .filter((g) => g !== active)
            .map(({ item, i }) => itemCard(s, item, 'In bag', 'review-' + i))
            .join('')
        : ''
    }
    ${slot === 'armor' || slot === 'shoulders' ? '<p>Guard absorbs losses before allies fall. It refills each march.</p>' : ''}`;
}
export function confirmSale(s: Save, i: number) {
  const item = s.bag[i];
  return (
    itemCard(s, item, 'In bag') +
    `<p>This removes the item from your bag.</p>
    <div class="actions"><button class="flat" data-do="review-${i}">Cancel</button>
    <button class="flat" data-do="sell-${i}">Sell ${coins(refund(item))}</button></div>`
  );
}
