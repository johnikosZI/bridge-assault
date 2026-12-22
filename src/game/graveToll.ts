import * as THREE from 'three';
import { Facets } from './art/facets';

// The Hollow King's signature. A bell tolls, one lantern swings out over a lane, and graves
// open everywhere else. The lantern always lights a lane next to the squad, never its own,
// so standing still is never the answer and the walk is never longer than one lane.

const FIRST = 0.35, GAP = 0.15, RECOVER = 0.35;
export const GRAVE_RADIUS = 1.9;

/** Seconds between the bell and the graves opening. */
export const tollWarning = (contract: boolean) => (contract ? 1.4 : 1.6);

export interface Toll {
  /** Centre of the lit lane. */
  safeX: number;
  /** Lanes where a grave opens. */
  graves: number[];
  warning: number;
}

/** Lane index the lantern moves to: always beside the squad's own. */
export function lanternLane(lanes: readonly number[], playerX: number, count: number) {
  let own = 0;
  for (let i = 1; i < lanes.length; i++) if (Math.abs(lanes[i] - playerX) < Math.abs(lanes[own] - playerX)) own = i;
  if (own === 0) return 1;
  if (own === lanes.length - 1) return own - 1;
  // From the middle, start towards whichever side the squad already leans, then alternate
  return own + ((playerX >= 0) === (count % 2 === 0) ? 1 : -1);
}

/** Hanging lantern, its cone of light and a ringed pool on the deck. */
function lanternLight() {
  const b = new Facets();
  const iron = 0x1d1c3a, flame = 0xeafff6;
  b.block(0, 7.3, 0, 0.07, 2.4, 0.07, iron);
  b.loft(0, 0, 6, [[5.95, 0.62, 0.62, iron], [6.4, 0, 0, iron]]);
  b.loft(0, 0, 6, [[5.0, 0.26, 0.26, flame], [5.5, 0.46, 0.46, flame], [5.95, 0.36, 0.36, flame]]);
  b.block(0, 4.93, 0, 0.72, 0.14, 0.72, iron);
  const body = b.geometry();
  const positions = [...body.getAttribute('position').array], colors: number[] = [];
  const paint = body.getAttribute('color').array;
  for (let i = 0; i < paint.length; i += 3) colors.push(paint[i], paint[i + 1], paint[i + 2], 1);
  body.dispose();
  const glow = new THREE.Color(0xa8ffd8);
  const put = (x: number, y: number, z: number, alpha: number) => {
    positions.push(x, y, z);
    colors.push(glow.r, glow.g, glow.b, alpha);
  };
  const SIDES = 28, R = 1.62;
  for (let i = 0; i < SIDES; i++) {
    const a = (i * Math.PI * 2) / SIDES, c = ((i + 1) * Math.PI * 2) / SIDES;
    const [s0, c0, s1, c1] = [Math.sin(a), Math.cos(a), Math.sin(c), Math.cos(c)];
    // Pool, then its bright rim, then the cone up to the lamp
    put(0, 0.1, 0, 0.62); put(s0 * R, 0.1, c0 * R, 0.3); put(s1 * R, 0.1, c1 * R, 0.3);
    const r = R + 0.17;
    put(s0 * R, 0.11, c0 * R, 0.95); put(s0 * r, 0.11, c0 * r, 0.95); put(s1 * R, 0.11, c1 * R, 0.95);
    put(s1 * R, 0.11, c1 * R, 0.95); put(s0 * r, 0.11, c0 * r, 0.95); put(s1 * r, 0.11, c1 * r, 0.95);
    const n = 0.4;
    put(s0 * R, 0.12, c0 * R, 0.1); put(s1 * R, 0.12, c1 * R, 0.1); put(s0 * n, 5, c0 * n, 0.55);
    put(s0 * n, 5, c0 * n, 0.55); put(s1 * R, 0.12, c1 * R, 0.1); put(s1 * n, 5, c1 * n, 0.55);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.visible = false;
  return mesh;
}

export class GraveToll {
  readonly light = lanternLight();
  private left = 0;
  private count = 0;
  private wait = 0;
  /** Seconds the current lantern has been out, and how long it stays. */
  private lit = 0;
  private stay = 0;
  private contract = false;
  private readonly toll: Toll = { safeX: 0, graves: [], warning: 0 };

  /** Arms the move and returns how long the whole of it lasts. */
  begin(contract: boolean): number {
    this.contract = contract;
    this.left = contract ? 3 : 2;
    this.count = 0;
    this.wait = FIRST;
    this.stay = this.lit = 0;
    this.light.visible = false;
    return FIRST + this.left * tollWarning(contract) + (this.left - 1) * GAP + RECOVER;
  }

  /** Runs on the combat clock alone, so a pause holds the lantern and the graves together.
   * Returns the toll that sounded on this step, if any. */
  step(dt: number, lanes: readonly number[], playerX: number, z: number): Toll | null {
    if (this.light.visible) {
      this.lit += dt;
      const grow = Math.min(1, this.lit / 0.16), fade = Math.min(1, Math.max(0, (this.stay + 0.12 - this.lit) / 0.12));
      this.light.visible = fade > 0;
      this.light.scale.set(grow * fade, 1, grow * fade);
    }
    if (!this.left) return null;
    this.wait -= dt;
    if (this.wait > 0) return null;
    const { toll } = this;
    const safe = lanternLane(lanes, playerX, this.count++);
    toll.warning = tollWarning(this.contract);
    toll.safeX = lanes[safe];
    toll.graves.length = 0;
    for (let i = 0; i < lanes.length; i++) if (i !== safe) toll.graves.push(lanes[i]);
    this.left--;
    this.wait += toll.warning + GAP;
    this.stay = toll.warning;
    this.lit = 0;
    this.light.position.set(toll.safeX, 0, z);
    this.light.scale.set(0.01, 1, 0.01);
    this.light.visible = true;
    return toll;
  }

  hide() {
    this.left = 0;
    this.light.visible = false;
  }
}
