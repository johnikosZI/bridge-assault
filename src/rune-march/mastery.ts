import type { Battle } from './battle.ts';
import type { Save } from './campaign.ts';
import { icon } from './icons.ts';

export const vows = [
  {
    name: 'Wind dancer',
    icon: 'wind',
    text: 'Dodge at the last instant twice. Leave red in its final 0.44s without protection.',
  },
  {
    name: 'Glass crown',
    icon: 'crystal',
    text: 'Just one diamond. No lantern rescue. Stop every Ruin cast and break every seal.',
  },
  {
    name: 'Star catcher',
    icon: 'star',
    text: 'Catch 3 of the 5 falling stars. Stand in their blue circles when they land.',
  },
] as const;
export const markReward = 80;

export class Mastery {
  readonly index: number;
  readonly vow: (typeof vows)[number];
  caught = 0;
  star?: { x: number; time: number };
  private launched = 0;
  earned = 0;

  constructor(index: number) {
    this.index = index;
    this.vow = vows[index];
  }
  label(b: Battle) {
    if (this.index === 0) return 'Perfect dodges · ' + Math.min(2, b.perfects) + '/2';
    if (this.index === 1) return 'Glass crown · ◆';
    return 'Stars · ' + this.caught + '/3';
  }
  // Nothing is launched on a menu boundary, in a duel or over a barricade.
  step(b: Battle, dt: number) {
    const j = b.journey;
    if (!j || this.index !== 2) return;
    if (this.star) {
      if ((this.star.time -= dt) > 0) return;
      if (Math.abs(this.star.x - b.x) < 0.98) {
        this.caught++;
        b.cue('relic', b.x, 0);
        j.announce(b, 'Star caught · ' + this.caught + '/3');
      }
      this.star = undefined;
    }
    if (this.caught === 3 || this.launched === 5 || b.walls.length) return;
    const { segment, elapsed } = j;
    if (
      (segment === j.route && elapsed > 5 && this.launched < 1) ||
      (segment === 'ambush' && elapsed > 1 + (this.launched - 1) * 5.8 && this.launched < 3) ||
      ((segment === 'chase' || segment === 'rift') &&
        elapsed > (segment === 'rift' ? 0.1 + (this.launched - 3) * 10.4 : 4 + (this.launched - 3) * 13) &&
        this.launched < 5)
    ) {
      this.star = { x: b.x >= 0 ? -2.64 : 2.64, time: 2.85 };
      this.launched++;
    }
  }
  met(b: Battle) {
    return b.status === 'won' && [b.perfects >= 2, true, this.caught >= 3][this.index];
  }
  bank(s: Save, b: Battle) {
    const bit = 1 << this.index;
    if (this.met(b) && !(s.crests[b.stage] & bit)) {
      s.crests[b.stage] |= bit;
      this.earned = markReward;
      b.gold += this.earned;
    }
  }
}

export function masteryCards(s: Save, stage: number) {
  return `<h3>${stage + 1} · Choose a vow</h3>
    <p>Win with a vow to earn its crest and ${markReward} gold once. The same stage still awards normal loot.</p>
    <div class="trail-choices">${vows
      .map(
        (v, i) =>
          `<button class="trail-card" data-do="vow-${stage}-${i}"><i>${icon(v.icon)}</i><span><b>${v.name}</b><small>${v.text}</small>
      <em>${s.crests[stage] & (1 << i) ? '◆ Crest earned' : '◇ Unclaimed'}</em></span><strong>›</strong></button>`,
      )
      .join('')}</div>`;
}

export function highPoint(b: Battle) {
  const j = b.journey;
  if (!j) return '';
  const { counter, signature: m, sky } = j;
  const line = (symbol: string, feat: string, score: string) =>
    `<div class="high-point">${icon(symbol)}<b>${feat}</b><span>${score}</span></div>`;
  if (m.dueling && m.done && m.turns && m.hits) {
    return line(
      'storm',
      { mage: 'Blink reversal', ranger: 'Snare reversal', paladin: 'Holy reversal' }[b.hero],
      m.name + ' · −' + m.damage + '%',
    );
  }
  if (sky.breaks === 2) return line('wings', 'Skywing returned', 'Both rings · Shield shattered');
  if (counter.kills > 0 && counter.count >= 2) {
    const name = { mage: 'Afterimage', ranger: 'Shatter', paladin: 'Retribution' }[b.hero];
    return line('storm', name + ' ×' + counter.count, counter.kills + (counter.kills === 1 ? ' kill' : ' kills'));
  }
  if (m.dueling && m.perfect) return line('crystal', m.name, 'Both rounds · −22%');
  if (j.pirates.won)
    return line('banner', 'Skyship captured', j.pirates.crew === 'home' ? 'Full crew · +90g' : 'Raiders repelled');
  if (j.reversal.perfect) return line('orbit', 'Perfect return', '−18% boss health');
  if (j.reserve.state === 'flanked')
    return line('banner', 'Reserve flank', '−' + j.reserve.percent + '% boss health');
  if (j.runeHits >= 2) return line('crystal', 'Rune strikes', 'Phases hit · ' + j.runeHits + '/3');
  if (j.company.won) return line('banner', 'Squad victory', 'Starforged loot');
  if (b.perfects) return line('wind', 'Perfect dodges', '×' + b.perfects);
  return '';
}

export function starGoals(b: Battle) {
  const goal = b.journey?.goal;
  const need = b.journey?.required ?? 0;
  const missing = [
    !b.companyStar ? 'Finish with 10 allies or cast two gate surges' : '',
    goal && !goal.met
      ? goal.name + (b.journey?.finale && b.journey.breaks.length ? ' · ' + b.journey.breaks[0] : '')
      : '',
  ].filter(Boolean);
  return `<div class="star-goals" aria-label="Star goals">${
    missing.length
      ? missing.map((goal) => '<span>☆ ' + goal + '</span>').join('')
      : b.feats < need
        ? ''
        : '<span>✦ All three stars</span>'
  }</div>`;
}

export function finesseReport(b: Battle) {
  const j = b.journey;
  if (!j || b.feats >= j.required) return '';
  const casts = j.enemyCasts;
  const sources: [string, number][] = [
    ['Dodge', Math.min(2, b.perfects)],
    ['sky rings', Number(j.sky.rings === 2)],
    ['wing strike', Number(j.sky.breaks === 2)],
    ['moth', Number(j.moth.perfect)],
    ['★ lock', Number(j.breakout.stars > 0)],
    ['Flank', Number(j.vanguard.saves > 0)],
    ['ambush', Number(j.ambush.outcome === 'repelled')],
    ['Reversal', Number(j.reversal.perfect)],
    [j.signature.name, Number(!j.signature.opening && j.signature.perfect)],
    [j.fury.escort ? 'Escort' : 'Fury', Number(j.fury.cancelled)],
    ['Turnabout', Number(j.signature.dueling && j.signature.turns > 0)],
    [j.special ? 'Echo' : 'Opening throw', Number(j.ambush.charged)],
    ['squad', Number(j.company.won)],
    ['breach', Number(j.herald === 'broken')],
    [j.pirates.won ? 'skyship' : j.route === 'vault' ? 'heist' : 'rescue', Number(j.raidBonus)],
    ['sweep', Number(j.sweep)],
    ['triple interrupt', Number(casts >= 3)],
    ['Late cast', j.precision - j.rift.brilliant],
    ['★ mirror', j.rift.brilliant],
    ['cache', j.caches],
    ['full set', Number(j.crossing.collected === 3)],
    ['rift', Number(j.rift.prize)],
  ];
  const list = sources
    .filter(([, n]) => n)
    .map(
      ([label, n]) =>
        label[0].toUpperCase() + label.slice(1) + ' +' + n + (label === 'Dodge' && b.perfects > 2 ? ' (cap)' : ''),
    )
    .join(' · ');
  const hint =
    b.stage === 0 && !j.goal.met
      ? 'Line up with the egg, tap Hatch and fly through both rings.'
      : b.stage === 2 && !j.goal.met && !j.moon.active
        ? 'Ride the blue current for 3s per boost.'
        : j.pirates.finished && !j.pirates.won
          ? 'Stand on the mark and tap your second skill on ★ to board for +1.'
          : j.breakout.round && !j.breakout.cleared
            ? j.special
              ? 'Break both locks with ' + j.signature.name + ' for an escort.'
              : 'Save your first spell. Collect the relic and Throw at both locks.'
            : j.breakout.cleared && !j.breakout.stars
              ? j.special
                ? 'Try a perfect dodge or a late interrupt.'
                : 'Wait for ★ to throw at a lock for +1.'
              : casts === 2
                ? '2/3 enemy casts interrupted · One more earns +1.'
                : j.secret && !j.caches
                  ? 'Hold a gold cache for 0.8s before breaking the last seal.'
                  : j.crossing.collected === 2
                    ? '2/3 collected. Finish the set for +1.'
                    : j.rift.outcome && !j.rift.prize
                      ? 'Wait for ★ before striking a gold mirror.'
                      : j.bond.ally && !j.company.won && b.party >= 8
                        ? 'Send four allies in the chase. Land two orders for +1.'
                        : !j.raidBonus
                          ? j.route === 'vault'
                            ? 'Catch both the gilded beast and goblin.'
                            : 'Open all three village cages for +1.'
                          : b.perfects < 2
                            ? 'Dodge as the gold ring lights up.'
                            : 'Stop a cast in its final 0.85s for +1.';
  return `<div class="finesse-report"><b>☆ Finesse ${b.feats}/${j.required}</b>${list ? ' · ' + list : ''}<span>${hint}</span></div>`;
}
