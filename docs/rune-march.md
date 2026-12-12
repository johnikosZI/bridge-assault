# Rune March

The standalone game lives at [/bridge-assault/rune-march/](https://johnikoszi.github.io/bridge-assault/rune-march/). Like Firehouse, it has a direct link, separate install icon, its own offline scope and no entry in the Bridge Assault menu. It stores campaign stars, upgrades, gold and the sound setting under `rune-march:v1` in local storage. Closing a battle before the result ends that attempt.

## Playing

Drag across the screen or use A/D or the arrow keys. The leader chooses the gate, targets treasure chests and determines whether a red mark hits. Power and haste stack for the current march. New mages over the 36-member limit are exchanged for five gold each. Use Space or tap the full star to cast Starfall. Press P or Escape to pause.

Each stage awards a star for clearing it, a star for keeping at least ten mages and a star for taking no losses. Replay unlocked stages in Campaign. The forge takes earned gold, and ranks apply from the next battle.

## Development

Run `npm run dev` and open `/rune-march/`. Run `npm test` for the simulation and `npm run build` for production. The build compiles the game as an independent Vite entry before generating a scoped service worker in `dist/rune-march/`. No sibling game assets or remote services are needed during play.

## Artwork

The built-in image generation tool created these two static illustrations. They were encoded as WebP for the game. The figures, bridge, particle effects, interface glyphs and audio are created in code.

### Cover

`rune-march/art/cover.webp`

> Use case: stylized-concept. Create the actual illustrated key art with a magnificent custom title treatment for the main menu of an original high-fantasy action RPG. Tall PORTRAIT 9:16 full bleed cover. The only text anywhere must be "RUNE MARCH". In the upper part, centered between 12 and 33 percent of image height, put a big ornate hand-forged gilded, chunky, beveled old fantasy serif logotype: RUNE on its own line directly above MARCH, tightly stacked, front facing, bright legible polished brass and ivory faces, chipped facets with dark blue 3D extrusion, fine angular wing filigree and a single luminous aquamarine north-star diamond set in the crest above the letters. Absolutely stunning original video game wordmark spanning most of the width, silhouette against the smoky indigo sky. No subtitle or additional words, no other UI. The main illustration fills the middle portion from 33 to 74 percent: a powerfully built heroic female elven battlemage with a heavy flowing teal hood and streaming copper hair, long pointed ears, luminous cyan eyes, oversized midnight-blue and gilded angular pauldrons and armored gauntlets, emerald cloak, dramatic 3/4 face in profile looking determined to the viewer's right. She holds a tall staff with glowing split golden prongs clasping a levitating intense cyan floating diamond. A bright swirl of spell light wraps around her. Her face is just BELOW the logo near the center-left, fairly large. Behind her on right across a magical stone bridge, silhouettes of a towering pointed castle on crags and jagged pines with hanging saffron banners and a soaring distant wyvern against a warm apricot sunset, a few bright embers. Keep bottom 26% low contrast, deep dark navy shaded folds of cloak and shadow, quiet space for menu buttons to be added later. Highest quality hand-painted, chunky exaggerated proportions, vibrant and graphic stylized shapes with thick confident brush strokes, dramatic rim light, exquisite chunky carved details, lavish classic early 2000s fantasy MMORPG expansion box art. Rich jade and teal, luminous turquoise vs orange-gold, deep shadowy sapphire blacks. Full bleed, no rectangular border, no fake buttons, no watermarks, no brand, no pre-existing characters or emblems.

### Valley

`rune-march/art/vale.webp`

> Use case: stylized-concept. Square full bleed background environment painting for an original fantasy game, a huge misty valley at sunset seen from high on a bridge, looking along the valley. In the upper middle, on the far side, a cluster of needle spires and stone turrets of an ancient dark elven citadel, slate-indigo spire roofs with gold detailing and tiny glowing windows, perched on a sheer rock outcrop dead center, silhouetted against the luminous golden apricot sky, with a few tiny silhouettes of distant flying wyverns. Important: top 10% just sky, the castle is between 10% and 32% from the top. Symmetrical framing with jagged receding ridges and tall pines along BOTH edges in the upper half of the picture, waterfalls plunging off distant cliffs into a deep turquoise misty chasm, autumnal golden trees. Lower 60 percent of the image almost entirely deep cool blue and teal misty abyss with wisps of blue atmospheric clouds, layered dark pine cliffs only at extreme left and right edges, negative space. No people, NO foreground, NO bridges or roads or floors, no text or border, no UI. A rich hand-painted classic high fantasy MMORPG environment painted with visible stylized angular brushwork, dramatic atmospheric depth, very readable bold shapes, rich indigo shadows with bright sunlit golden accents, detailed, painterly. Completely original setting.
