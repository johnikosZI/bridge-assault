import { heroes } from './heroes.ts';
import { icon } from './icons.ts';
import { available, levelOf, levelCap, progress, trees, skillState, type Growth, type Talent } from './talents.ts';
import type { Battle } from './battle.ts';

export function xpBar(xp: number) {
  const { level, current, needed, percent } = progress(xp);
  const label = needed ? current + ' / ' + needed + ' XP' : xp + ' XP · Max';
  return `<div class="level-track"><div><strong>Lv. ${level}</strong><span>${label}</span></div>
    <div class="xp-track"><i style="width:${percent}%"></i></div></div>`;
}

export function growthLink(s: Growth, b?: Battle) {
  const left = available(s);
  const gained = b ? Math.floor(levelOf(s.xp) / 2) - Math.floor(levelOf(b.initialXP) / 2) : 0;
  const levelUp = b && levelOf(s.xp) > levelOf(b.initialXP);
  const button = `<button data-do="skills" class="growth-link ${left ? 'has-point' : ''}">
    ${xpBar(s.xp)}
    <span>${icon('skills')}Skills${left ? `<b>${left}</b>` : ''} ›</span></button>`;
  if (!b) return button;
  const gain = gained ? '+' + gained + ' skill point' + (gained === 1 ? '' : 's') : levelUp ? 'Level up!' : '';
  if (b.journey) return (gain ? '<div class="xp-earned"><strong>' + gain + '</strong></div>' : '') + button;
  const recap =
    b.tutorial && !b.xp
      ? 'Practice replay'
      : b.kills + ' ' + (b.kills === 1 ? 'kill' : 'kills') + ' · +' + b.xp + ' XP';
  return `<div class="xp-earned"><span>${recap}</span><strong>${gain}</strong></div>${button}`;
}

export function skillTree(s: Growth, chosen?: Talent, training = false) {
  const h = heroes[s.hero];
  const paths = trees[s.hero];
  const left = available(s);
  const firstOpen = paths.map((path) => path.nodes.find((n) => !s.talents.includes(n.id))).find(Boolean);
  const target = chosen ?? firstOpen?.id ?? paths[0].nodes[0].id;
  const path = paths.find((p) => p.nodes.some((n) => n.id === target))!;
  const tier = path.nodes.findIndex((n) => n.id === target);
  const node = path.nodes[tier];
  const state = skillState(s, target);
  const owned = state === 'learned' || state === 'refundable';
  const level = levelOf(s.xp);
  const nextPoint = level >= levelCap ? 'All eight points earned' : 'Next point at level ' + (level + 2 - (level % 2));
  const lastLearned = path.nodes.filter((n) => s.talents.includes(n.id)).at(-1);
  const action =
    state === 'locked'
      ? 'Requires ' + path.nodes[tier - 1].name
      : state === 'learned'
        ? 'Refund ' + lastLearned!.name + ' first'
        : state === 'refundable'
          ? 'Refund 1 point'
          : left
            ? 'Learn · 1 point'
            : 'No points left';
  const canChange = state === 'refundable' || (state === 'open' && left > 0);
  return `<div class="skillbook">
    <div class="tree-head"><span><strong>${h.hero} · ${h.name}</strong><b>${left} skill point${left === 1 ? '' : 's'}</b></span>${xpBar(s.xp)}</div>
    <div class="tree-note">${training && left > 0 && !s.talents.length ? 'Pick a top skill and tap Learn.' : nextPoint + '. Learn from top to bottom.'}</div>
    <div class="talent-tree">${paths
      .map(
        (branch) => `<div style="--path:${branch.color}">
      <h3>${branch.name}</h3>
      ${branch.nodes
        .map((n) => {
          const locked = skillState(s, n.id) === 'locked';
          const active = s.talents.includes(n.id);
          return `<button data-do="inspectSkill-${n.id}" aria-pressed="${n.id === target}" aria-label="${n.name}, ${locked ? 'locked' : active ? 'learned' : 'open'}" class="node ${active ? 'learned' : locked ? 'locked' : 'open'}">
        <span>${icon(n.icon)}${locked || active ? `<i>${active ? '✓' : icon('lock')}</i>` : ''}</span>
        <small>${n.name}</small></button>`;
        })
        .join('')}</div>`,
      )
      .join('')}</div>
    <div class="node-info" style="--path:${path.color}" aria-live="polite">
      <strong>${node.name}</strong><small>${owned ? 'Learned' : state === 'locked' ? 'Locked' : path.name + ' · Tier ' + (tier + 1)}</small>
      <p>${node.text}</p>
      <button class="${canChange && !owned ? 'hero' : 'flat'}" data-do="${owned ? 'refundSkill' : 'learnSkill'}-${node.id}" ${canChange ? '' : 'disabled'}>${action}</button>
    </div>
    <p class="tree-note">Active next march. Refund lower skills first.</p>
    <button class="flat tree-back" data-do="close">Done</button></div>`;
}
