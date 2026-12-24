import type { ArmorPalette } from './uniforms';
import type { PartBuilder } from './soldiers';

/**
 * Trooper pieces from the Hollow March and Titan's Reach, authored in the same hip-joint space as the
 * rest of soldiers.ts and merged into the same buffers, so wearing them never costs a draw call.
 * `portrait` adds the fronts and small inlays that the chase camera, always above and behind, cannot see.
 */

const IRON = 0x262a3d, SILVER = 0xa9b4cc, GHOST = 0x9dffd2;
const BRONZE = 0xb87a3c, BRASS = 0xe0a94f, SEA = 0x5fe0d6, DEEP = 0x12303a, ROPE = 0xd9c08c;

// ---------------------------------------------------------------------------
// Uniforms
// ---------------------------------------------------------------------------

/** Grave Watch: a ragged watchman's cloak over the shoulders and a lit lamp at the hip. */
export function addGraveWatch(b: PartBuilder, a: ArmorPalette, bare: { hat: boolean; pack: boolean }, detail: boolean): void {
  // The mantle steps out over the shoulders so the squad reads as cloaked from above
  b.wedge(.27, .47, .085, .27, 0, .315, .01, a.suit)
    .box(.24, .03, .235, 0, .358, 0, a.panel)
    // Hip lamp
    .box(.082, .1, .082, -.235, -.045, .05, a.beacon)
    .box(.1, .024, .1, -.235, .014, .05, a.trim);
  if (detail) {
    b.box(.1, .02, .1, -.235, -.103, .05, a.trim)
      .box(.05, .05, .02, 0, .325, -.137, a.trim, 0, 0, Math.PI / 4)
      .box(.026, .026, .022, 0, .325, -.146, a.beacon, 0, 0, Math.PI / 4);
  }
  if (bare.hat) b.taper(.015, .075, .12, 4, 0, .7, .06, a.trim, .7);
  if (!bare.pack) return;
  // Two torn tails either side of the pack
  for (const s of [-1, 1]) {
    b.wedge(.13, .07, .33, .022, s * .15, .13, .205, a.shoulder, .16, 0, s * .1);
    if (detail) b.wedge(.06, .015, .1, .02, s * .1, -.07, .228, a.suit, .16, 0, s * .05);
  }
}

/** Titan Hunter: an oilskin with a sou'wester brim, bronze pauldrons and a coil of harpoon line. */
export function addTitanHunter(b: PartBuilder, a: ArmorPalette, bare: { hat: boolean; pack: boolean }, detail: boolean): void {
  for (const s of [-1, 1]) {
    b.wedge(.1, .17, .06, .22, s * .195, .335, 0, a.shoulder, 0, 0, -s * .3);
    if (detail) b.box(.035, .02, .16, s * .2, .372, 0, a.trim, 0, 0, -s * .3);
  }
  // Flared coat hem
  b.wedge(.31, .37, .12, .26, 0, -.03, 0, a.plate);
  if (detail) b.box(.05, .26, .02, .04, .2, -.137, a.panel, 0, 0, .5).box(.07, .05, .024, 0, .035, -.135, a.trim);
  if (bare.hat) b.wedge(.29, .37, .022, .21, 0, .475, .2, a.helmet, .38);
  if (!bare.pack) return;
  // The line sits over the pack as a square coil with a barbed head sticking out
  b.box(.21, .21, .035, 0, .17, .247, ROPE, 0, 0, Math.PI / 4)
    .box(.1, .1, .04, 0, .17, .252, a.pack, 0, 0, Math.PI / 4)
    .box(.026, .56, .026, .02, .3, .285, a.trim, 0, 0, -.62)
    .cone(.055, .13, .215, .575, .285, a.panel, 0, -.62);
}

/** Sleigh Guard: fur collar and cuffs, a floppy hat over the helmet and a full sack over the pack. */
export function addSleighGuard(b: PartBuilder, a: ArmorPalette, bare: { hat: boolean; pack: boolean }, detail: boolean): void {
  const FUR = 0xfff8ee, BOWS = [0x3fbf78, 0x5b9cff];
  b.wedge(.3, .36, .06, .27, 0, .335, 0, FUR)
    .box(.35, .045, .28, 0, .075, 0, FUR)
    .box(.31, .05, .22, 0, .022, 0, 0x2a1c18);
  if (detail) b.box(.075, .06, .03, 0, .022, -.115, a.trim).box(.05, .19, .02, 0, .19, -.138, FUR);
  if (bare.hat) {
    b.cyl(.232, .24, .075, 8, 0, .515, 0, FUR)
      .taper(.115, .218, .19, 8, 0, .645, .01, a.helmet)
      .taper(.05, .11, .15, 6, .035, .765, .06, a.helmet, .75, 0, -.35)
      .ball(.062, .075, .8, .13, FUR);
  }
  if (!bare.pack) return;
  b.gourd(.165, .2, 8, 0, .17, .25, a.pack)
    .taper(.09, .05, .07, 6, 0, .395, .24, a.pack)
    .cyl(.062, .062, .03, 6, 0, .355, .24, a.trim);
  // Two presents that would not fit
  for (const s of [-1, 1]) {
    b.box(.085, .085, .085, s * .075, .41, .22, BOWS[s < 0 ? 0 : 1], .2, s * .4, s * .3)
      .box(.09, .022, .09, s * .075, .41, .22, FUR, .2, s * .4, s * .3);
  }
}

// ---------------------------------------------------------------------------
// Hats
// ---------------------------------------------------------------------------

export function addPumpkin(b: PartBuilder, portrait: boolean): void {
  const RIND = 0xff8420, GLOW = 0xffe45c;
  b.gourd(.235, .19, 12, 0, .5, 0, RIND)
    // Candlelight leaks out around the cut lid, which is the side the chase camera sees
    .taper(.105, .125, .016, 6, 0, .672, 0, GLOW)
    .taper(.06, .12, .04, 6, 0, .7, 0, 0xe96c12)
    .taper(.022, .042, .1, 5, .012, .755, .01, 0x58793a, .22, 0, -.2);
  if (!portrait) return;
  for (const s of [-1, 1]) {
    b.cone(.05, .075, s * .085, .545, -.216, GLOW, 0, s * .1)
      .box(.05, .036, .03, s * .083, .423, -.21, GLOW, 0, -s * .3, s * .5);
  }
  b.cone(.022, .035, 0, .495, -.232, GLOW)
    .box(.12, .038, .03, 0, .41, -.216, GLOW)
    .box(.03, .022, .036, .025, .425, -.219, RIND)
    .box(.03, .022, .036, -.03, .397, -.219, RIND);
}

export function addDiver(b: PartBuilder, portrait: boolean): void {
  b.cyl(.225, .25, .06, 6, 0, .35, 0, BRONZE)
    .gourd(.212, .195, 9, 0, .51, 0, BRASS, 0)
    // Crown grille and the air valve on the back
    .cyl(.075, .085, .05, 6, 0, .7, 0, BRONZE)
    .rod(.075, .05, 6, 0, .53, .2, BRONZE, Math.PI / 2)
    .rod(.047, .062, 6, 0, .53, .204, SEA, Math.PI / 2);
  for (const s of [-1, 1]) b.rod(.072, .05, 6, s * .2, .52, 0, BRONZE, 0, 0, Math.PI / 2);
  if (!portrait) return;
  b.rod(.125, .045, 10, 0, .505, -.195, BRONZE, Math.PI / 2)
    .rod(.095, .052, 10, 0, .505, -.198, 0x0f4a55, Math.PI / 2)
    .box(.022, .1, .02, -.035, .525, -.226, 0xbdfff6, 0, 0, -.6);
  for (const s of [-1, 1]) b.rod(.05, .056, 8, s * .204, .52, 0, SEA, 0, 0, Math.PI / 2).ball(.02, s * .15, .378, -.185, 0xffdf9a);
  b.ball(.02, 0, .378, -.232, 0xffdf9a);
}

// ---------------------------------------------------------------------------
// Packs
// ---------------------------------------------------------------------------

export function addCoffin(b: PartBuilder, portrait: boolean): void {
  // Silver rim, a crack of ghost light, then the lid: three stacked six-sided slabs
  const slab = (grow: number, depth: number, z: number, color: number, x = 0) => {
    b.wedge(.19 + grow, .33 + grow, .13 + grow / 2, depth, x, .435 + grow / 4, z, color)
      .wedge(.33 + grow, .17 + grow, .37 + grow / 2, depth, x, .185 - grow / 4, z, color);
  };
  slab(.035, .1, .17, SILVER);
  slab(.012, .02, .228, GHOST);
  slab(-.02, .03, .247, 0x5d3a4e, .012);
  b.box(.07, .07, .014, .012, .37, .266, SILVER, 0, 0, Math.PI / 4)
    .box(.036, .2, .014, .012, .2, .266, SILVER);
  if (portrait) {
    b.box(.034, .034, .016, .012, .37, .273, GHOST, 0, 0, Math.PI / 4);
    for (const s of [-1, 1]) b.box(.03, .03, .02, .012 + s * .1, .33, .262, SILVER).box(.026, .026, .02, .012 + s * .055, .045, .262, SILVER);
  }
}

export function addAnchor(b: PartBuilder, portrait: boolean): void {
  const IRONWORK = 0x9fc0c4;
  b.box(.23, .2, .09, 0, .22, .15, DEEP)
    .box(.24, .04, .1, 0, .3, .15, BRONZE)
    // Shank, stock and ring
    .box(.06, .5, .055, 0, .25, .245, IRONWORK)
    .box(.3, .05, .06, 0, .41, .25, BRONZE)
    .box(.12, .12, .035, 0, .54, .245, IRONWORK, 0, 0, Math.PI / 4)
    .box(.062, .062, .042, 0, .54, .247, DEEP, 0, 0, Math.PI / 4);
  for (const s of [-1, 1]) {
    // Each arm bends up to a broad fluke
    b.box(.15, .065, .055, s * .068, .025, .245, IRONWORK, 0, 0, s * .38)
      .box(.12, .06, .055, s * .168, .09, .245, IRONWORK, 0, 0, s * .95)
      .cone(.075, .15, s * .215, .185, .245, BRASS, 0, s * .12);
    if (portrait) b.ball(.03, s * .15, .41, .25, BRASS);
  }
  if (portrait) {
    // A few turns of line around the shank
    for (const y of [.18, .225, .27]) b.box(.09, .026, .08, 0, y, .247, ROPE, 0, 0, .18);
  }
}

// ---------------------------------------------------------------------------
// Guns (centreline x 0.02, y 0.185)
// ---------------------------------------------------------------------------

export function reaperRifle(g: PartBuilder, x: number, y: number, portrait: boolean): PartBuilder {
  g.box(.055, .1, .2, x + .012, y - .012, .05, 0x5d3a4e)
    .box(.07, .1, .24, x, y, -.15, IRON)
    .box(.034, .036, .28, x, y + .008, -.4, SILVER)
    .box(.045, .05, .1, x, y + .075, -.14, GHOST);
  // The scythe blade leaves the muzzle and hooks out and up, clear of the wearer's own shoulder
  const blade: [number, number, number, number, number][] = [
    [.05, .035, .16, .075, -.95], [.15, .125, .15, .06, -.68], [.225, .235, .13, .042, -.36],
  ];
  for (const [dx, dy, length, width, turn] of blade) g.box(width, length, .022, x + dx, y + dy, -.5, 0xdfe8ff, 0, 0, turn);
  g.cone(.03, .12, x + .25, y + .345, -.5, GHOST, 0, -.06)
    .box(.075, .075, .06, x, y + .008, -.5, IRON);
  if (portrait) {
    g.box(.046, .11, .055, x, y - .09, -.14, IRON, .25)
      .box(.076, .03, .1, x, y, -.18, GHOST)
      .box(.04, .02, .02, x, y + .045, -.3, SILVER);
  }
  return g;
}

export function harpoonGun(g: PartBuilder, x: number, y: number, portrait: boolean): PartBuilder {
  g.box(.06, .1, .17, x + .012, y - .012, .04, 0x7a4d2c)
    .box(.085, .115, .24, x, y, -.14, 0x2f7076)
    // Air bottle on top, launch tube in front
    .rod(.045, .2, 6, x, y + .092, -.13, BRASS, Math.PI / 2)
    .box(.066, .066, .2, x, y, -.34, BRONZE)
    // Long enough for the head to clear the helmet as the chase camera sees it
    .box(.03, .03, .4, x, y, -.6, 0xcfe4e6)
    .cone(.09, .2, x, y, -.88, 0xeafcff, -Math.PI / 2);
  // Barbs sweep back from the head
  for (const s of [-1, 1]) g.box(.03, .026, .17, x + s * .08, y, -.77, BRASS, 0, -s * .6);
  g.box(.1, .1, .05, x + .055, y - .03, -.24, ROPE, 0, 0, Math.PI / 4);
  if (portrait) {
    g.box(.05, .05, .06, x + .058, y - .03, -.24, DEEP, 0, 0, Math.PI / 4)
      .box(.046, .09, .05, x, y - .085, -.1, DEEP, -.25)
      .box(.09, .02, .06, x, y + .035, -.36, SEA);
  }
  return g;
}
