# Bridge Assault campaign playtest

All 35 stages reached the victory screen in the revised build. Tests ran the browser game at a 390 × 844 viewport with automated steering, perk selection and Overdrive. Each run started at the stage entrance on a disposable save with the campaign's expected squad upgrade levels. We tried both gate-focused and weapon-focused play, including runs with upgraded weapons. Runs used seeded randomness. The sample measures reachability, routing and difficulty spikes. It does not measure human enjoyment or completion rates.

## Campaign observations

- **Canyon Gorge.** Gates and caches reward different routes. On Stage 7 the Juggernaut's rockfall and delayed aftershock now give the finale its own dodge pattern.
- **Magma Foundry.** Arriving at a boss with very few survivors can turn the fight into a long grind. One initial Stage 10 run took about 150 seconds from reaching the final boss to victory. At the Stage 14 finale, breaking the pylons now cancels incoming fissures and earns a damage window.
- **Frostbite Peaks.** The pillar and the following raider pack used to share a lane. Rounding the pillar now lines up shots at the pack. Frostbite Viaduct kept its original opener. Whiteout Ridge gives players a weapon cache before its first tight turns and brings its necromancer in later.
- **Toxic Citadel.** Short dips into acid give the player an offensive option. The Stage 28 boss now brings a pool within reach of the squad. Landing acid rounds breaks its armor and triggers a marked slam.
- **Crimson Empire.** Warlord’s Bastion now offers gates and a powder-keg play before the elite gauntlets. In Stage 35, players can cross behind three successive artillery blasts. The contract rematch uses five.

## Verified victories

Each time below is the first observed victory for that stage in the final verification batch. Times are simulated play time. The stages were tested independently.

| Stage | Name | Squad upgrade level per track | Clear time |
| --- | --- | --- | --- |
| 1 | Canyon Bridge | 1 | 2:08 |
| 2 | Dustwind Span | 2 | 1:51 |
| 3 | Rattlesnake Trestle | 2 | 1:58 |
| 4 | Vulture Roost | 3 | 1:56 |
| 5 | Prospector's Drop | 3 | 2:16 |
| 6 | Grand Canyon Span | 4 | 2:04 |
| 7 | Sunscorch Gate | 4 | 2:21 |
| 8 | Magma Causeway | 5 | 1:59 |
| 9 | Cinder Works | 5 | 2:12 |
| 10 | Slagfall Crossing | 6 | 1:59 |
| 11 | Bellows Run | 6 | 2:08 |
| 12 | Caldera Crossing | 7 | 2:02 |
| 13 | Crucible Deck | 7 | 2:15 |
| 14 | The Great Smelter | 8 | 2:33 |
| 15 | Frostbite Viaduct | 8 | 1:52 |
| 16 | Icicle Pass | 9 | 2:08 |
| 17 | Whiteout Ridge | 9 | 1:59 |
| 18 | Glacier Highway | 10 | 2:25 |
| 19 | Avalanche Shelf | 10 | 2:09 |
| 20 | Crevasse Arch | 11 | 2:15 |
| 21 | Summit of Storms | 11 | 2:22 |
| 22 | Plague Viaduct | 12 | 2:30 |
| 23 | Sludge Locks | 12 | 2:35 |
| 24 | Venom Aqueduct | 13 | 2:41 |
| 25 | Miasma Rampart | 13 | 2:46 |
| 26 | Rotgut Sprawl | 14 | 2:37 |
| 27 | Spore Bastion | 14 | 2:49 |
| 28 | Citadel Core | 15 | 2:53 |
| 29 | Crimson Keep | 15 | 2:36 |
| 30 | Bloodbanner Road | 16 | 2:48 |
| 31 | Iron Legion Parade | 16 | 2:42 |
| 32 | Warlord's Bastion | 17 | 2:59 |
| 33 | Siegebreaker Bridge | 17 | 2:40 |
| 34 | Throne Approach | 18 | 3:07 |
| 35 | Emperor's Causeway | 18 | 3:17 |

## World crossings

All five crossings reached their ammo chests on a 390 × 844 mobile WebKit viewport with automated steering. Each test began with its world boss unlocked and checked the handoff from the boss victory screen. The next campaign world opened on reaching the chest. Crimson ended in the Imperial Treasury with Piercing Ammo. Clearing a crossing, losing, and replaying preserved the gold balance.

Successful runs took 104–117 seconds of gameplay. Each squad advanced 348 metres, backed up 74–120 metres while firing at the pursuing army, then advanced when the wave broke or the squad reached its rally point. Each retreat stayed inside the destination world. The checks tracked movement during troop exchanges, pickups while backpedalling, and progress through all three legs. Choosing the smaller gain at every fork lost on all five routes with the same steering strategy.

An untouched pack of 18 raiders cost 18 troops in each lane. Switching lanes just before contact charged one troop per surviving raider. Two packs reaching the line together with 18 and 1 survivors took an 80-troop squad to 62, then 61. A lethal breach ended the crossing. At the right rail, a squad of 1,140 collected a ×2 pad. Its combat count reached 2,280 while its 96 visible soldiers kept the same proportions.

Chromium checks followed each bridge across the border into its destination. A separate saved-game check kept previously opened worlds and converted an older perfect slalom score into Cryo Ammo.

## Other modes

The earlier campaign pass also cleared the boss contracts twice at stage-appropriate upgrades without a commander ultimate.

Boot Camp reached graduation from level-one stats. Endless reached wave four in a separate run. Real-device touch comfort and player preference still need human playtesting.
