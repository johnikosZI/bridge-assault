# Notes for anyone changing Bridge Assault

## Numbers that jump or show the wrong digit on PC

**What it looks like.** The army number flickers between two values while the squad steers. The count in the top bar stays right. Enemy, boss and barrel numbers can do it too.

**Why it happened.** On 15 December 2026, commit `d067a37` moved every label into one draw, `CounterBatch` in `src/game/textures.ts`. That passes each digit and the digit count from the vertex shader to the fragment shader as a `varying`, which the graphics card blends across the label. Blending can turn 2 into 1.9999999. The shader rounds that down to pick a digit, so the last digit repeats the one before it and 45 shows as 44. The error changes with the camera, so the number flickers. An RTX 4090 drew about 40% of frames wrong. A software renderer drew them all correctly, and the unit tests don't use a graphics card, so nothing caught it until PR #4 on 31 December 2026.

**The rule.** A whole number that a shader uses to choose something (a digit, a count, a colour, a type) must cross to the fragment shader as `flat varying`. If it has to be blended, compare it with a half-way value such as `> 1.5`. Never use `int()`, `floor()` or `==` on a blended value.

**The check.** After changing a label shader, run this on a PC with a real graphics card:

    PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs node scripts/check-labels.mjs

It draws 624 labels in Chrome and compares each with the simpler one-label drawing. It fails if any differ. `npm test` only checks that the `flat` keywords are still there.

If a number jumps again, run the check first. If it passes, the cause is something else, such as the troop count itself changing.

## Computers and phones

On a computer the game fills the window. `src/ui/wide.css` holds that layout, and it applies only to a landscape window with a mouse, so phones and tablets keep the layout in `shell.css`. `src/ui/pc.ts` holds the menu keys and the mouse wording for text that says "tap" or "drag". Add new touch wording there.

The camera never frames a shape wider than 9:16 (`FRAMED_ASPECT` in `src/game/engine.ts`). A wide window shows more scenery, but the same length of bridge as a phone, so scores stay comparable. Keep it that way.

After changing layout or steering, run both playtests:

    PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs node scripts/play-pc.mjs
    PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs node scripts/play-mobile.mjs

## Hidden games are locked

Each release encrypts Splash & Ding!, Dino Ride, Monster Ruckus and the Greek word game after the build, with `scripts/lock-games.mjs`. The site serves a password page and sealed files. The player's browser unlocks them and remembers the key, so one password opens all four. Dad, Duck! has its own separate password.

- The password is the GitHub Actions secret `HIDDEN_GAMES_PASSWORD`. Never write it in this repository, which is public. Changing the secret and running the deploy again locks everybody out until they type the new one.
- A new hidden game must be added to `LOCKED_GAMES` in that script, or it is published unlocked.
- A new file type needs an entry in `TYPES`. The release stops if one is missing.
- `tests/release.mjs` checks the games before they are locked, and `tests/locked.mjs` checks them after. To try it here:

      node scripts/build.mjs
      HIDDEN_GAMES_PASSWORD=test node scripts/lock-games.mjs
      HIDDEN_GAMES_PASSWORD=test node --test tests/locked.mjs
