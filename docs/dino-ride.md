# Dino Ride

[Dino Ride](https://johnikoszi.github.io/bridge-assault/dino-ride/) launches separately from the other games, like Firehouse. It has its own Home Screen icon, install scope and offline cache. Open it online once to cache the game.

Pick the yellow trailer or the small black bike, then press Play. Tap the path to jump, ring the bell for a flip and press the pink face for a prank. The ride waits for a tap at each dinosaur. Pause to change vehicles or go home.

The game source lives in `dino-ride/`. Use `npm run dev` and open `/dino-ride/`. Run `npm test`, `npm run build` and `node --test tests/release.mjs` before shipping.

The public game uses device speech for core directions. A family link carries an optional key in the URL fragment for 29 recordings. Anyone with that full link can hear the recordings. Keep the link, original photos and unencrypted audio out of source control. The browser can remember the key locally for later launches.

The first four pranks each get their own line. Subsequent pranks mix in different reactions. Tapping the T. rex again after greeting it triggers a roar. At the finish, wait for the high five and both closing lines before replaying.

The encrypted asset consists of a fresh 12-byte IV, AES-GCM ciphertext and a 16-byte authentication tag. The decrypted bank starts with a little-endian 16-bit header length and a padded JSON map of IDs to sample counts. The clips follow in order as signed, mono 24 kHz little-endian PCM16. The narrator creates each Web Audio buffer and mouth animation on first use.
