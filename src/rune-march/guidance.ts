import { castTime } from './combat.ts';
import type { Battle } from './battle.ts';
import { techniques, runes, echoes, finishingMoves } from './expedition.ts';
import { orders } from './company.ts';
import { signatures } from './signature.ts';
import { keysToFlight } from './moth.ts';
import { trialLimit } from './worlds.ts';

// One short instruction in play. Pause can explain that exact situation
// without a deadline, even when the guide is opened and closed again.
export function explain(b: Battle): string {
  const j = b.journey;
  const [first, second] = techniques[b.hero];
  if (b.tutorial) return b.instruction;
  if (b.trial) return 'Win in ' + trialLimit + ' seconds. Three hits break the crown.';
  if (!j) return '';
  if (j.lesson.active) return 'Slide out of red as the marker turns gold. This practice hit cannot hurt you.';
  if (j.prompt?.kind === 'camp') return 'Pick a second power. Both last this march.';
  if (j.prompt) return 'The main road gives you a companion. Detours offer extra rewards.';
  if (j.liveFork) return 'Tap or steer left for allies, right for gold. Your power lasts this march.';
  if (j.signature.active)
    return signatures[b.realm][1] + (j.signature.raid ? ' Use the same move to open both locks.' : '');
  if (j.reversal.active) return 'Catch the relic, then aim at the boss and tap Throw. Gold hits harder.';
  if (j.fury.active)
    return j.fury.escort
      ? 'Your rescued allies are stopping the opening attack.'
      : 'Follow the relic. Tap Break to stop one wave, or wait for gold to reflect them all.';
  if (j.ambush.casting || j.channel)
    return (
      'Spikes mean interrupt. Line up with ' +
      b.chapter.boss +
      ' and tap ' +
      first.short +
      ' to save a diamond. Gold spikes earn Finesse.'
    );
  if (j.sky.egg)
    return 'Tap Hatch under the egg to double the next gate, even while ' + first.short + ' is recharging.';
  if (j.sky.flying)
    return j.sky.dueling
      ? 'Steer through a ring to break the shield. A second ring hurts the boss.'
      : 'Steer to aim fire. Fly through both rings for star charge and Finesse.';
  if (j.pirates.active)
    return (
      {
        mage: 'Stand in the portal and Blink when the hook turns gold.',
        ranger: 'Aim ahead of the ship and set Trap when the hook turns gold.',
        paladin: 'Stand in the gold lane and tap Heal as the hook lands.',
      }[b.hero] + ' One catch saves the crew.'
    );
  if (j.breakout.active) {
    const prize = j.route === 'village' ? 'cage' : 'chest';
    return (
      j.breakout.spec[2] +
      ' Line up with the ' +
      prize +
      ' and tap Throw. Throw when the bar turns gold for an extra 35g.'
    );
  }
  if (j.crossing.drop)
    return j.crossing.drop.vault
      ? 'Stand on the gold mark until the idol reaches you. Each catch earns more gold. Dodge the blades next.'
      : 'Move onto the mark and stay until the lantern reaches you. It clears enemies and gives +1 guard.';
  if (j.company.fighting) return orders[b.hero].detail + ' Win twice to save your squad and improve your loot.';
  if (j.eclipse) return 'Stand on gold. Dodge when the target turns red.';
  if (j.segment === 'rift')
    return 'Aim at the gold mirror with spikes and tap ' + first.short + '. Two hits open a shortcut.';
  if (j.rite.left) return j.rite.spec.text;
  if (j.moth.available(j) && j.moth.away && !j.moth.time) return keysToFlight[j.echo!] + ' to reveal the moth.';
  if (j.moth.available(j) && j.moth.time)
    return j.moth.away
      ? j.moth.order(b)
      : 'Follow the golden moth. Tap ' + second.short + ' to catch it and open a shortcut.';
  if (b.units.some((u) => castTime(b, u)))
    return 'Spikes mean interrupt. Line up and tap ' + first.short + ' before the spell lands.';
  if (b.mastery?.star) return b.mastery.vow.text;
  if (b.danger) return 'Dodge the red lane. A last-second dodge can mend a diamond.';
  if (b.walls.length) return 'Follow the coins to the gap in the barricade. Let enemies outside your lane pass.';
  if (j.bond.approach(j)) return 'Steer left for fire or right for ice. Stay there until the bar empties.';
  if (j.sailing) return 'Stay in the moving stream of light. Each tailwind adds 8% power for this march.';
  if (j.segment === 'ambush')
    return j.route === 'vault'
      ? 'Catch the falling idols for gold. Move out of the closing lane after each catch.'
      : 'Catch the lanterns in your lane to light beacons and protect your allies.';
  if (j.segment === 'vault') return 'Shoot the goblin to earn extra treasure during the duel.';
  if (j.segment === 'village') return 'Shoot cages to free allies. Their lantern can save a diamond in the duel.';
  if (j.target) return 'Shoot the webs first, then defeat the Broodmother.';
  if (b.boss)
    return (
      'Keep ' +
      b.chapter.boss +
      ' between your aim lines. Move out of red and use ' +
      first.short +
      ' to interrupt a spell.'
    );
  return 'Drag to aim and choose gates. Shots fire automatically. Dodge red lanes.';
}

export function runeInfo(b: Battle) {
  const j = b.journey;
  if (!j) return '';
  return (
    [...j.runes].map((key) => '<p><b>' + runes[key].name + '</b> ' + runes[key].text + '</p>').join('') +
    (j.echo
      ? '<p>' + echoes[j.echo].text + '</p><p>Bonus hit once per phase · ' + finishingMoves[j.echo] + '</p>'
      : '')
  );
}

// Extra interruptions and army controls are opt-in. These are display
// preferences, kept separate from all three characters' campaign saves.
export type Preferences = { detours: boolean; orders: boolean };
export function preferences(raw: string | null): Preferences {
  let data;
  try {
    data = JSON.parse(raw ?? '{}');
  } catch {
    /* Ignore a broken preference without touching the roster. */
  }
  return { detours: data?.detours === true, orders: data?.orders === true };
}
export function options(prefs: Preferences) {
  return `<div class="play-options">
 <label><input type="checkbox" data-pref="detours" ${prefs.detours ? 'checked' : ''}><span><b>Offer detours</b><small>Choose a side path after the crossing.</small></span></label>
 <label><input type="checkbox" data-pref="orders" ${prefs.orders ? 'checked' : ''}><span><b>Show army orders</b><small>Send allies to block, flank or run missions.</small></span></label>
 </div>`;
}
export function takeMainRoad(b: Battle, prefs: Pick<Preferences, 'detours'>) {
  return !prefs.detours && b.journey?.prompt?.kind === 'detour' && b.choose(1);
}

// Timed orders have priority over Reserve, which can be used later.
export function armyOrder(b: Battle, prefs: Preferences) {
  const j = b.journey;
  if (!j) return;
  if (j.vanguard.deployed) return 'dodge';
  if (prefs.orders) {
    if (j.pirates.canCrew(b)) return 'crew';
    if (j.vanguard.getTarget(b)) return 'block';
    if (j.company.available(j, b)) return 'send';
  }
  if ((prefs.orders || j.reserve.ready) && j.reserve.available(b)) return 'reserve';
}
