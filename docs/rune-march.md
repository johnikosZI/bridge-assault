# Rune March

The standalone game lives at [/bridge-assault/rune-march/](https://johnikoszi.github.io/bridge-assault/rune-march/). Like Firehouse, it has a direct link, separate install icon, its own offline scope and no entry in the Bridge Assault menu. It stores campaign stars, upgrades, gold and the sound setting under `rune-march:v1` in local storage. Closing a battle before the result ends that attempt.

## Playing

Use **Switch** on the home screen to choose Aelyra the Battlemage, Kest the Ranger or Borin the Paladin. Each has 12 stages and a separate character save. Existing progress stays with Aelyra. Sound is shared. New characters can take **First Steps** or choose a stage from **Campaign**. Replay the six lessons through **Campaign** or **Guide**. First completion earns 60 gold and a class weapon.

Drag across the screen or use A/D or the arrow keys. The leader chooses the gate, targets treasure chests and determines whether a red mark hits. Power and haste stack for the current march. New mages over the 36-member limit are exchanged for five gold each. Shots target enemies in your aim lane. Follow coins through gaps in the barricades, intercept purple soul thieves before they take three allies, and leave the red path before the incoming wave reaches your leader. Use Space or tap the full star to trigger your class ability. Press P or Escape to pause.

Each stage awards a star for clearing it, a star for keeping at least ten mages and a star for taking no losses. Replay unlocked stages in Campaign. The forge takes earned gold, and ranks apply from the next battle.

## Equipment

Chests and defeated bosses drop class gear. The first item in each empty slot equips automatically. In **Gear**, compare the items in your weapon or armor tab, equip a replacement or sell spare items. Guard from armor absorbs losses and refills on the next march. Duplicate drops turn into gold.

**Vendor** has three items per rotation. A win or defeat rotates the stock, and a 15-gold refresh cycles it early. Each new stage cleared raises the stock level for that hero. The vendor previews the change to each equipment stat.

## Development

Run `npm run dev` and open `/rune-march/`. Run `npm test` for the simulation and `npm run build` for production. The build compiles the game as an independent Vite entry before generating a scoped service worker in `dist/rune-march/`. No sibling game assets or remote services are needed during play.

## Artwork

The built-in image generation tool created these static illustrations. They were encoded as WebP for the game. The figures, bridge, particle effects, interface glyphs and music are created in code. The sound effects mix synthesis with twelve short recordings. Credits are in `public/rune-march/audio/credits.txt`.

### Cover

`rune-march/art/cover.webp`

> Use case: stylized-concept. Create the actual illustrated key art with a magnificent custom title treatment for the main menu of an original high-fantasy action RPG. Tall PORTRAIT 9:16 full bleed cover. The only text anywhere must be "RUNE MARCH". In the upper part, centered between 12 and 33 percent of image height, put a big ornate hand-forged gilded, chunky, beveled old fantasy serif logotype: RUNE on its own line directly above MARCH, tightly stacked, front facing, bright legible polished brass and ivory faces, chipped facets with dark blue 3D extrusion, fine angular wing filigree and a single luminous aquamarine north-star diamond set in the crest above the letters. Absolutely stunning original video game wordmark spanning most of the width, silhouette against the smoky indigo sky. No subtitle or additional words, no other UI. The main illustration fills the middle portion from 33 to 74 percent: a powerfully built heroic female elven battlemage with a heavy flowing teal hood and streaming copper hair, long pointed ears, luminous cyan eyes, oversized midnight-blue and gilded angular pauldrons and armored gauntlets, emerald cloak, dramatic 3/4 face in profile looking determined to the viewer's right. She holds a tall staff with glowing split golden prongs clasping a levitating intense cyan floating diamond. A bright swirl of spell light wraps around her. Her face is just BELOW the logo near the center-left, fairly large. Behind her on right across a magical stone bridge, silhouettes of a towering pointed castle on crags and jagged pines with hanging saffron banners and a soaring distant wyvern against a warm apricot sunset, a few bright embers. Keep bottom 26% low contrast, deep dark navy shaded folds of cloak and shadow, quiet space for menu buttons to be added later. Highest quality hand-painted, chunky exaggerated proportions, vibrant and graphic stylized shapes with thick confident brush strokes, dramatic rim light, exquisite chunky carved details, lavish classic early 2000s fantasy MMORPG expansion box art. Rich jade and teal, luminous turquoise vs orange-gold, deep shadowy sapphire blacks. Full bleed, no rectangular border, no fake buttons, no watermarks, no brand, no pre-existing characters or emblems.

### Valley

`rune-march/art/vale.webp`

> Use case: stylized-concept. Square full bleed background environment painting for an original fantasy game, a huge misty valley at sunset seen from high on a bridge, looking along the valley. In the upper middle, on the far side, a cluster of needle spires and stone turrets of an ancient dark elven citadel, slate-indigo spire roofs with gold detailing and tiny glowing windows, perched on a sheer rock outcrop dead center, silhouetted against the luminous golden apricot sky, with a few tiny silhouettes of distant flying wyverns. Important: top 10% just sky, the castle is between 10% and 32% from the top. Symmetrical framing with jagged receding ridges and tall pines along BOTH edges in the upper half of the picture, waterfalls plunging off distant cliffs into a deep turquoise misty chasm, autumnal golden trees. Lower 60 percent of the image almost entirely deep cool blue and teal misty abyss with wisps of blue atmospheric clouds, layered dark pine cliffs only at extreme left and right edges, negative space. No people, NO foreground, NO bridges or roads or floors, no text or border, no UI. A rich hand-painted classic high fantasy MMORPG environment painted with visible stylized angular brushwork, dramatic atmospheric depth, very readable bold shapes, rich indigo shadows with bright sunlit golden accents, detailed, painterly. Completely original setting.

### Heroes and equipment

`rune-march/art/armory.webp`

> An original premium fantasy role playing game ICON SPRITE ATLAS on a 3:4 portrait canvas. Exactly 12 square painted icons arranged in a strict grid of 3 equal columns and 4 equal rows. All twelve tiles exactly square and equal in size, occupying full canvas touching, edge to edge, every cell filled, NO visible dividers NO frames NO margins, no text, no typography. Each tile has one strong large central subject with a painterly plain deep navy vignette background, contrasting subtle color glow behind, highlights and rim lights, bold silhouettes readable at 60px. Very polished stylized chunky handpainted heroic fantasy MMORPG illustration with confident thick brush strokes, ornate gold trim, rich contrast. Strict order:
> TOP ROW 3 SQUARES are close-up head portraits facing 3/4 toward viewer showing faces large. LEFT a determined female elven sorceress with copper hair and luminous cyan eyes, teal emerald hood trimmed in gold. CENTER a cool and serious dark-skinned male forest archer with swept-back braided white hair, emerald green leather leaf armor, quiver. RIGHT a strong older dwarven knight with large fiery red beard, golden winged helm, heavy golden pauldrons and a red cloak.
> SECOND ROW 3 SQUARES are equippable relics on diagonals without characters: LEFT an ornate gilded wizard staff with a large floating bright cyan diamond in split golden prongs. CENTER a beautiful crescent green and gold elven recurve bow with leaf spikes and green gems. RIGHT a chunky one handed enchanted square sun hammer with blazing orange runes and a golden head.
> THIRD ROW 3 SQUARES are just chest armor, no heads: LEFT a teal sorcerer's robe with a glowing blue diamond clasp and gold shoulder pauldrons. CENTER an ornate green ranger leather tunic with leaf-form shoulders and crisscross leather straps. RIGHT a radiant gold plate cuirass with a crimson gemstone and exaggerated pauldrons.
> BOTTOM ROW 3 SQUARES: LEFT the cheerful face of a jovial green goblin traveling merchant with a monocle, big ears and a purple turban. CENTER a golden treasure chest full of sparkling loot. RIGHT a massive blacksmith's anvil with glowing coals. No brands. No lettering or text. Make a precise grid of three columns by four rows, with each illustration contained in its own square.
