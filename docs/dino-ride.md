# Dino Ride

[Dino Ride](https://johnikoszi.github.io/bridge-assault/dino-ride/) launches separately from the other games, like Firehouse. It has its own Home Screen icon, install scope and offline cache. Open it online once to cache the game.

Tap the map on the title screen to pick any of the ten rides. Pick the yellow trailer or the small black bike, then press Play. Tap the path to jump, ring the bell for a flip and press the pink face for a prank. The ride waits for a tap at each dinosaur. Pause to change vehicles or go home.

At the finish, the green arrow starts the next ride. The round orange arrow repeats the current ride. The map opens the picker, and the green arrow returns to it after Rainbow Castle. The game remembers your most recent choice and each ride’s best star count on this device.

Oliver, Dad and the three dinosaur friends change clothes automatically with the destination. Oliver keeps his outfit when switching between the trailer and his bike. Look for bee wings in Honey Hills, frog helmets at Lily Pond and royal capes at Rainbow Castle.

## Bonus stars

There’s one optional star at each stop. Tap the picture on the left or use the matching control. The picture stays while the dinosaur waits. You can always greet the dinosaur and finish the ride without earning any stars.

| Ride | How to earn a star |
| --- | --- |
| 1. Dino Valley | Tap the floating star. |
| 2. Bubble Bay | Pop all three bubbles. |
| 3. Honey Hills | Ring the bell to send the bee flying. |
| 4. Snowy Peaks | Tap three times to build a snowman. |
| 5. Candy Lane | Prank Dad to make candy rain down. |
| 6. Cactus Canyon | Jump for a flower. |
| 7. Lily Pond | Light all three fireflies. |
| 8. Balloon Park | Inflate the balloon with three taps. |
| 9. Crystal Cave | Play all three crystal chimes in any order. |
| 10. Rainbow Castle | Ring the bell at the first stop, jump at the second and prank Dad at the third. |

## Development

The game source lives in `dino-ride/`. Use `npm run dev` and open `/dino-ride/`. Run `npm test`, `npm run build` and `node --test tests/release.mjs` before shipping.

The public game uses device speech for core directions. A family link carries an optional key in the URL fragment for 29 recordings. Anyone with that full link can hear the recordings. Keep the link, original photos and unencrypted audio out of source control. The browser can remember the key locally for later launches.

The first four pranks each get their own line. Subsequent pranks mix in different reactions. Tapping the T. rex again after greeting it triggers a roar. At the finish, wait for the high five and both closing lines before replaying.

The encrypted asset consists of a fresh 12-byte IV, AES-GCM ciphertext and a 16-byte authentication tag. The decrypted bank starts with a little-endian 16-bit header length and a padded JSON map of IDs to sample counts. The clips follow in order as signed, mono 24 kHz little-endian PCM16. The narrator creates each Web Audio buffer and mouth animation on first use.

## Updates and sound

Tap the circular arrow at the upper right of the title screen to check for updates and see the installed build. The game also checks at launch, on return to the app, when the device reconnects and every 15 minutes while visible. A new worker takes over after the entire release is cached. The page reloads at the title screen, including after Pause → Home. An active or paused ride stays intact. An installation from before the arrow was added may need to be closed and reopened online once.

On iPhone or iPad, Play requests media playback for voices, music and effects. Older WebKit uses a silent inline audio loop during play. Pause and mute stop that loop. To check the sound without a family link, start a ride and tap the bell at the lower left.

## Saving Dad’s voice

Save the full family link as the bookmark or use Add to Home Screen from that page. The family manifest omits `start_url` so the browser can launch the saved document URL with its private fragment. The public manifest still opens the public path. Keep the family bookmark private.

For an existing shortcut, open it and tap the circular arrow on the title screen. If it says “Dad’s voice is on,” the recordings loaded. Otherwise choose **Restore Dad’s voice**, paste the full private link and tap **Save voice**. The app verifies the link locally against the encrypted recordings before storing the key in that installation. The pasted link is never fetched.
