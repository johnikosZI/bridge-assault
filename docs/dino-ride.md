# Dino Ride

[Dino Ride](https://johnikoszi.github.io/bridge-assault/dino-ride/) launches separately from the other games, like Firehouse. It has its own Home Screen icon, install scope and offline cache. Open it online once to cache the game.

Pick the yellow trailer or the small black bike, then press Play. Tap the path to jump, ring the bell for a flip and press the pink face for a prank. The ride waits for a tap at each dinosaur. Pause to change vehicles or go home.

The game source lives in `dino-ride/`. Use `npm run dev` and open `/dino-ride/`. Run `npm test`, `npm run build` and `node --test tests/release.mjs` before shipping.

The first prank uses a device voice by default. A family link carries an optional key in the URL fragment for a recorded line. Anyone with that full link can hear it. Keep the link, original photos and unencrypted recording out of source control. The browser can remember the key locally for later launches. The encrypted asset consists of a 12-byte IV, 24 kHz mono PCM encrypted with AES-GCM, and the 16-byte authentication tag.
