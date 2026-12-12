import { growthLink } from './growthUI.ts';
import { levelOf } from './talents.ts';
import { worlds } from './worlds.ts';
import type { Battle } from './battle.ts';
import { classes, heroes, type Hero } from './heroes.ts';
import {
  bagSorts,
  legend,
  type BagPage,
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
import { traitColor } from './appearance.ts';
import { portrait } from './portrait.ts';
import { icon } from './icons.ts';
import { startingStats, type Save } from './campaign.ts';

export function battleHint(b: Battle) {
  if (b.tutorial) {
    const danger = b.strikes.some(
      (s) => !(s.delay && s.delay > 0) && s.time > b.starTime && Math.abs(b.x - s.x) < s.width,
    );
    if (b.lesson === 7) return { text: '', danger: false };
    if (danger) return { text: 'Move out of red!', danger: true };
    if (b.walls.length) return { text: 'Follow the coins', danger: false };
    if (b.units.some((u) => u.kind === 'thief')) return { text: 'Stop the thief!', danger: false };
    if (b.units.some((u) => u.kind === 'chest')) return { text: 'Aim at the chest', danger: false };
    if (b.boss && !b.inLane(b.boss)) return { text: 'Line up with the Keeper', danger: false };
  }
  const text = b.starTime
    ? b.ability + ' · ' + Math.ceil(b.starTime) + 's'
    : b.blessing
      ? worlds[b.realm].rune + ' · ' + Math.ceil(b.blessing) + 's'
      : b.frost
        ? 'Frost · ' + Math.ceil(b.frost) + 's'
        : b.tutorial && b.charge >= 100
          ? 'Tap the star'
          : '';
  return { text, danger: false };
}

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
      <strong>Lv. ${levelOf(s.xp)} · ${h.campaign} &nbsp; ${s.stars.filter(Boolean).length}/${s.stars.length}</strong>
      <small>${h.attack}</small></span></button>`;
      })
      .join('') + '<p>Each hero has a separate save.</p>'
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
function statName(k: Stat, value: number) {
  return k === 'allies' && Math.abs(value) === 1 ? 'ally' : statLabels[k].toLowerCase();
}
function description(item: Item) {
  const stats = bonus(item);
  return statKeys
    .filter((k) => stats[k])
    .map((k) => '+' + format(k, stats[k]) + ' ' + statName(k, stats[k]))
    .join(' · ');
}
function relic(hero: Hero, slot: Slot, item?: Item) {
  const col = classes.indexOf(hero);
  const row = { head: 0, shoulders: 1, hands: 2, legs: 0, boots: 1, neck: 2, weapon: 1, armor: 2 }[slot];
  const atlas =
    slot === 'weapon' || slot === 'armor'
      ? ''
      : slot === 'legs' || slot === 'boots' || slot === 'neck'
        ? 'lower'
        : 'upper';
  const dye = item ? '--dye:' + traitColor(item) : '';
  return `<i aria-hidden="true" class="tile ${atlas} ${item ? 'dyed' : ''}" style="background-position:${col * 50}% ${(row * 100) / (atlas ? 2 : 3)}%;${dye}"></i>`;
}
const qualities = ['Fine', 'Rare', 'Epic', 'Legendary'];
function itemDetails(s: Save, item: Item, state: string, mode: 'full' | 'same-effect' | 'show-deltas' = 'full') {
  const rank = rarity(item);
  const effect = mode === 'same-effect' ? undefined : legend(item);
  return `${relic(s.hero, item.slot, item)}
    <div><small>${state} · ${labels[item.slot]} · Lv. ${item.level} ${qualities[rank]}${item.crowned ? ' · ♛ Crowned' : ''}${item.enchanted ? ' · ✦ Starforged' : ''}${item.marks ? ' · ◆ ' + item.marks * 3 + '% power included' : ''}</small>
    <b>${itemName(s.hero, item)}</b>
    ${mode === 'show-deltas' ? '' : '<div class="numbers">' + description(item) + '</div>'}${item.enchanted ? '<small class="squad-effect">✦ Squad · Stars summon 4 flankers</small>' : ''}${effect ? '<small class="legend-effect">' + effect.text + '</small>' : ''}</div>`;
}
function itemCard(s: Save, item: Item, state: string, action?: string) {
  const tag = action ? 'button' : 'div';
  return `<${tag} class="gear-card quality-${rarity(item)}" ${action ? 'data-do="' + action + '"' : ''}>
    ${itemDetails(s, item, state)}${action ? '<span class="inspect" aria-hidden="true">›</span>' : ''}</${tag}>`;
}

// Use the same starting stats and signed differences in rewards, the bag and the shop.
function statChanges(s: Save, item: Item) {
  const current = startingStats(s),
    next = startingStats(s, item);
  return statKeys
    .filter((k) => next[k] !== current[k])
    .map((k) => {
      const diff = next[k] - current[k];
      return {
        key: k,
        now: format(k, current[k]),
        after: format(k, next[k]),
        delta: (diff > 0 ? '+' : '−') + format(k, Math.abs(diff)),
        label: statName(k, diff),
        tone: diff > 0 ? 'gain' : 'loss',
      };
    });
}

function otherPower(s: Save, item: Item) {
  if (!legend(item)) return '';
  const alt = { ...item, alternate: !item.alternate };
  return `<button class="other-power" data-do="attune-${s.bag.indexOf(item)}"><b>⇄ Switch to ${itemName(s.hero, alt)}</b><span>${legend(alt)!.text}</span></button>`;
}
export function reward(s: Save, item: Item, tutorial = false) {
  const i = s.bag.findIndex((g) => sameItem(g, item));
  if (i < 0) return itemCard(s, item, 'Sold');
  const equipped = s.bag[s[item.slot]];
  const alternate = otherPower(s, s.bag[i]);
  const powers = alternate
    ? '<details class="fold"><summary>Switch legendary power</summary>' + alternate + '</details>'
    : '';
  if (s[item.slot] === i) return itemCard(s, item, 'Equipped', 'review-' + i) + powers;
  const changes = statChanges(s, item)
    .map(({ delta, label, tone }) => `<strong class="${tone}">${delta} ${label}</strong>`)
    .join('');
  const worn = equipped
    ? `<div class="reward-worn quality-${rarity(equipped)}">${itemDetails(s, equipped, 'Equipped', legend(item) === legend(equipped) ? 'same-effect' : 'full')}</div>`
    : '<small class="reward-empty">Nothing equipped in this slot</small>';
  const hint = tutorial ? '<p class="loot-hint">Tap the item to compare, or Equip to wear it now.</p>' : '';
  return `${hint}<div class="gear-card reward">
    <button class="reward-review" data-do="review-${i}">
      <div class="reward-drop quality-${rarity(item)}">${itemDetails(s, item, 'In bag', !equipped && changes ? 'show-deltas' : 'full')}<span class="inspect" aria-hidden="true">›</span></div>
      ${worn}
    </button>
    <div class="reward-actions">
      <div class="reward-change">${changes ? '<span>If equipped</span>' + changes : 'Same starting stats'}</div>
      <button class="flat reward-equip" data-do="equip-${i}">Equip</button>
    </div>
  </div>${powers}`;
}
function compare(s: Save, item: Item) {
  const rows = statChanges(s, item)
    .map(
      ({ key, now, after, delta, tone }) =>
        `<tr><th scope="row">${statLabels[key]}</th><td>${now}</td>
        <td class="${tone}">${delta}</td><td>${after}</td></tr>`,
    )
    .join('');
  if (!rows) return '<p>Same starting stats.</p>';
  return `<table class="compare" aria-label="Starting stats next march"><thead><tr><th>Stat</th><th>Now</th><th>Change</th><th>If equipped</th></tr></thead><tbody>${rows}</tbody></table>`;
}
export function vendor(s: Save) {
  return (
    `<div class="trader">${tile(9)}<div><b>Piprik’s caravan</b><small>Restocks after battle. Purchases go to your bag.</small></div>${coins(s.gold)}</div>` +
    stock(s)
      .map((it, i) => {
        const price = cost(it);
        const owned = s.bag.findIndex((g) => sameItem(g, it));
        if (owned >= 0) return itemCard(s, it, s[it.slot] === owned ? 'Equipped' : 'In bag', 'review-' + owned);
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

export function character(s: Save) {
  const h = heroes[s.hero],
    stats = startingStats(s);
  let spares = 0;
  const slotButtons = slots
    .map((slot) => {
      const item = s.bag[s[slot]];
      const count = s.bag.filter((g) => g.slot === slot).length - Number(!!item);
      spares += count;
      return `<button data-do="slot-${slot}" class="slot ${item ? 'quality-' + rarity(item) : 'vacant'}">
      <span>${relic(s.hero, slot, item)}${count ? '<b aria-label="' + count + ' in bag">' + count + '</b>' : ''}
      ${item ? '<em>Lv. ' + item.level + '</em>' : ''}</span>${labels[slot]}${item ? '' : '<span class="empty-label"> · Empty</span>'}</button>`;
    })
    .join('');
  return `<div class="sub identity"><b>${h.hero} · ${h.name}</b>${coins(s.gold)}</div>
    ${growthLink(s)}
    <div class="paperdoll"><button class="figure" data-do="portrait" aria-label="Enlarge ${h.hero}’s portrait">${portrait(s)}${icon('expand')}</button>${slotButtons}</div>
    <p class="slot-hint">Tap a slot to compare gear.</p>
    <h3>Starting stats</h3><div class="attributes">${statKeys.map((k) => `<div><strong>${format(k, stats[k])}</strong>${statLabels[k]}</div>`).join('')}</div>
    <div class="actions"><button class="flat bag-link" data-do="bag">${icon('bag')} Bag (${spares})</button>
    <button class="flat" data-do="forge">Forge</button><button class="flat" data-do="vendor">Vendor</button></div>`;
}

function bagTile(s: Save, i: number, selected: boolean) {
  const item = s.bag[i];
  const rank = rarity(item);
  const label = `${itemName(s.hero, item)}, ${labels[item.slot]}, level ${item.level}, ${qualities[rank]}, ${description(item)}`;
  return `<button class="bag-tile quality-${rank}" data-do="inspect-${i}"
      aria-pressed="${selected}" aria-label="${label}">
      ${relic(s.hero, item.slot, item)}<span>Lv ${item.level}</span></button>`;
}

function bagDetail(s: Save, bag: BagPage) {
  const i = bag.selected;
  const item = i === undefined ? undefined : s.bag[i];
  const slot = item?.slot ?? bag.filter;
  const equipped = slot === 'all' ? undefined : s.bag[s[slot]];
  if (!item && !equipped) {
    return `<p>${slot === 'all' ? 'No spare gear in your bag.' : 'No gear for this slot.'}</p>
      <div class="actions"><button class="flat" data-do="${slot === 'all' ? 'gear' : 'bag'}">${slot === 'all' ? 'Character' : 'All slots'}</button>
      <button class="flat" data-do="vendor">Vendor</button></div>`;
  }
  const current = equipped
    ? `<div class="bag-worn">${itemCard(s, equipped, 'Equipped')}
    <button class="take-off" data-do="unequip-${slot}">Unequip</button></div>`
    : '<p class="empty-slot">Nothing equipped in this slot.</p>';
  if (!item || item === equipped)
    return `${current}${equipped ? otherPower(s, equipped) : ''}<button class="bag-look"  data-do="gear" aria-label="View character">${portrait(s)}<span>Character ›</span></button>`;
  return `${itemCard(s, item, 'In bag')}${otherPower(s, item)}${current}
    ${compare(s, item)}
    <div class="actions bag-actions"><button class="hero" data-do="equip-${i}">Equip</button>
      <button class="flat" data-do="confirm-${i}">Sell ${coins(refund(item))}</button></div>`;
}

export function inventory(s: Save, bag: BagPage, notice = '') {
  const filterLabels = { all: 'All slots', ...labels };
  const filterLabel = `${filterLabels[bag.filter]} (${bag.counts[bag.filter]})`;
  const filterOptions = (['all', ...slots] as const)
    .map(
      (k) =>
        `<button value="${k}" aria-pressed="${bag.filter === k}">
          ${k === 'all' ? icon('bag') : relic(s.hero, k)}${filterLabels[k]} <span>${bag.counts[k]}</span></button>`,
    )
    .join('');
  const sortOptions = Object.entries(bagSorts)
    .map(([key, label]) => `<button value="${key}" aria-pressed="${bag.sort === key}">${label}</button>`)
    .join('');
  const cells = bag.items.map((i) => bagTile(s, i, i === bag.selected)).join('');
  const empty = '<i class="bag-empty" aria-hidden="true"></i>'.repeat(bag.capacity - bag.items.length);
  const pager =
    bag.pages === 1
      ? ''
      : `<div class="bag-pages">
    <button class="flat" aria-label="Previous bag page" data-do="previous" ${bag.page === 0 ? 'disabled' : ''}>‹</button>
    <span>Page ${bag.page + 1} of ${bag.pages}</span>
    <button class="flat" aria-label="Next bag page" data-do="next" ${bag.page === bag.pages - 1 ? 'disabled' : ''}>›</button></div>`;
  return `<div class="bag-tools">
      <details name="bag-picker"><summary id="bag-filter" aria-label="Filter by slot, ${filterLabel}">${filterLabel}</summary>
        <div class="bag-options slot-options">${filterOptions}</div></details>
      <details name="bag-picker"><summary id="bag-sort" aria-label="Sort bag by ${bagSorts[bag.sort]}">${bagSorts[bag.sort]}</summary>
        <div class="bag-options">${sortOptions}</div></details>${coins(s.gold)}</div>
    <div class="bag-grid" role="group" aria-label="Items in your bag">${cells}${empty}</div>${pager}
    <div class="bag-detail" aria-live="polite">${notice ? '<p class="bag-notice">' + notice + '</p>' : ''}${bagDetail(s, bag)}</div>`;
}
export function confirmSale(s: Save, i: number) {
  const item = s.bag[i];
  return (
    itemCard(s, item, 'In bag') +
    `<p>This removes the item from your bag.</p>
    <div class="actions"><button class="flat" data-do="cancel-sale">Cancel</button>
    <button class="flat" data-do="sell-${i}">Sell ${coins(refund(item))}</button></div>`
  );
}
