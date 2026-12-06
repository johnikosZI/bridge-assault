import { COMMANDER_CATALOG, getCommanderUpgradeCost } from './progression';
import type { CommanderId, SaveData } from './types';

// Only these four commanders could be bought before recruitment moved to campaign finales.
const prices: Partial<Record<CommanderId, number>> = {
  vanguard: 900,
  paladin: 1800,
  pyromancer: 2800,
  chrono: 4200,
};

export function legacyCandidates(owned: CommanderId[]) {
  return owned.filter((id) => prices[id] !== undefined);
}

export function refundOptions(save: SaveData) {
  if (save.commanderRefundGold !== undefined) return [];
  return COMMANDER_CATALOG.flatMap((cmd) => {
    const price = prices[cmd.id];
    if (
      !price ||
      !save.legacyCommanderCandidates?.includes(cmd.id) ||
      !save.unlockedCommanders.includes(cmd.id)
    )
      return [];
    const earned = save.unlockedStage > cmd.bossStage || (save.stageStars[cmd.bossStage] ?? 0) > 0;
    let gold = price;
    if (!earned) {
      const level = Math.min(cmd.maxLevel, save.commanderLevels[cmd.id] ?? 1);
      for (let n = 1; n < level; n++) gold += getCommanderUpgradeCost(cmd, n);
    }
    return [{ id: cmd.id, name: cmd.name, stage: cmd.bossStage, earned, gold }];
  });
}

// Unbeaten bosses return to the campaign, including a refund for levels bought on them.
// Cleared bosses keep their levels. Only the player knows whether they also paid for those unlocks.
export function refundCommanders(save: SaveData, reported: ReadonlySet<CommanderId>, expectedGold: number) {
  const options = refundOptions(save).filter((option) => !option.earned || reported.has(option.id));
  const gold = options.reduce((sum, option) => sum + option.gold, 0);
  if (!gold || gold !== expectedGold) return false;
  const returned = new Set(options.filter((option) => !option.earned).map((option) => option.id));
  save.unlockedCommanders = save.unlockedCommanders.filter((id) => !returned.has(id));
  for (const id of returned) delete save.commanderLevels[id];
  if (save.selectedCommander && returned.has(save.selectedCommander))
    save.selectedCommander = save.unlockedCommanders[0] ?? null;
  save.gold += gold;
  save.commanderRefundGold = gold;
  return true;
}
