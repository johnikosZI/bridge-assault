import * as THREE from 'three';
import { lean, slope, sway, type BreakPlan, type BreakRun } from '../breakRules';

const ROWS = 24;
const COLS = 8;
const THICK = 1.2;
/** The ordinary deck: how far it reaches, and where its mesh sits. */
const NEAR = 35;
const FAR = -285;
const DECK_LENGTH = 220;
const DECK_Y = -0.6;
const GRAVITY = 17;
const LOST = -26;
const NEVER = 1e6;
const SLAB_VERTS = COLS * 8 + 8;
const CELL_VERTS = 24;
const TOTAL_VERTS = SLAB_VERTS * 2 + ROWS * COLS * CELL_VERTS;
/** Corners of a stone, four on top then four below, in the order its six faces use them. */
const FACES = [0, 1, 2, 3, 7, 6, 5, 4, 4, 5, 1, 0, 5, 6, 2, 1, 6, 7, 3, 2, 7, 4, 0, 3];
const FACE_NORMALS = [0, 1, 0, 0, -1, 0, 0, 0, 1, 1, 0, 0, 0, 0, -1, -1, 0, 0];

const MARKS = 420;
const FIGURES = 26;

/** A rope hangs between posts that stand four rows apart. */
const ropeHeight = (row: number) => 1.25 - 0.42 * Math.sin(Math.PI * ((row % 4) / 4));

const smooth = (v: number) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };

/**
 * A stretch of deck that comes apart. While it is on screen it takes the place of the ordinary deck's
 * geometry, on the same mesh and material, so the hole and every tumbling stone are part of the one
 * draw the deck already costs. The markings are a second draw and the falling soldiers a third.
 */
export class BrokenDeck {
  readonly root = new THREE.Group();
  private readonly geometry = new THREE.BufferGeometry();
  private readonly position = new THREE.BufferAttribute(new Float32Array(TOTAL_VERTS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly normal = new THREE.BufferAttribute(new Float32Array(TOTAL_VERTS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly uv = new THREE.BufferAttribute(new Float32Array(TOTAL_VERTS * 2), 2);

  // Corner lattice: stage x and metres into the section
  private readonly gridX = new Float32Array((ROWS + 1) * (COLS + 1));
  private readonly gridS = new Float32Array((ROWS + 1) * (COLS + 1));
  private readonly fallAt = new Float32Array(ROWS * COLS);
  private readonly loose = new Float32Array(ROWS * COLS);
  private readonly sink = new Float32Array(ROWS * COLS);
  private readonly spin = new Float32Array(ROWS * COLS * 3);
  private readonly corner = new Float32Array(8 * 3);
  private readonly turn = new THREE.Matrix4();
  private readonly euler = new THREE.Euler();
  private readonly quat = new THREE.Quaternion();
  private readonly scale = new THREE.Vector3(1, 1, 1);
  private readonly spot = new THREE.Vector3();

  private readonly marks: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly inkAt = new THREE.BufferAttribute(new Float32Array(MARKS * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly ink = new THREE.BufferAttribute(new Float32Array(MARKS * 4 * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private drawn = 0;

  private readonly figures: THREE.InstancedMesh;
  private readonly fallers = Array.from({ length: FIGURES }, () => ({ live: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, spin: 0 }));
  private cursor = 0;

  private deck: THREE.Mesh | null = null;
  private whole: THREE.BufferGeometry | null = null;
  private wholeZ = 0;
  private from = 0;

  constructor(figure: THREE.BufferGeometry, cloth: THREE.Material) {
    const index: number[] = [];
    for (let v = 0; v < TOTAL_VERTS; v += 4) index.push(v, v + 1, v + 2, v, v + 2, v + 3);
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('normal', this.normal);
    this.geometry.setAttribute('uv', this.uv);
    this.geometry.setIndex(index);
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 600);

    const lines = new THREE.BufferGeometry();
    const order: number[] = [];
    for (let v = 0; v < MARKS * 4; v += 4) order.push(v, v + 1, v + 2, v, v + 2, v + 3);
    lines.setAttribute('position', this.inkAt);
    lines.setAttribute('color', this.ink);
    lines.setIndex(order);
    this.marks = new THREE.Mesh(lines, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false,
    }));
    this.marks.frustumCulled = false;
    this.marks.visible = false;
    this.marks.renderOrder = 3;

    this.figures = new THREE.InstancedMesh(figure, cloth, FIGURES);
    this.figures.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.figures.frustumCulled = false;
    this.figures.count = 0;
    this.figures.visible = false;
    for (let i = 0; i < FIGURES; i++) this.figures.setColorAt(i, new THREE.Color(1, 1, 1));
    this.root.add(this.marks, this.figures);
  }

  get open(): boolean {
    return this.deck !== null;
  }

  /** Metres the bridge has moved since the deck was cut. */
  get travelled(): number {
    return this.deck ? this.deck.position.z - this.wholeZ : 0;
  }

  /** The squad's current uniform, so the soldiers who fall look like the ones who march. */
  dress(figure: THREE.BufferGeometry): void {
    this.figures.geometry = figure;
  }

  /** Swaps the ordinary deck for one cut into stones. */
  cut(deck: THREE.Mesh, run: BreakRun): void {
    this.heal();
    const { plan, u } = run;
    this.deck = deck;
    this.whole = deck.geometry as THREE.BufferGeometry;
    this.wholeZ = deck.position.z;
    this.from = u;
    this.layStones(plan);
    this.laySlabs(plan, u);
    deck.geometry = this.geometry;
    this.marks.visible = true;
    this.pose(run, 0, 0, false);
  }

  /** Puts the ordinary deck back. Nobody sees it: the broken part is behind the camera by now. */
  heal(): void {
    this.marks.visible = false;
    if (!this.deck || !this.whole) return;
    this.deck.geometry = this.whole;
    this.deck.position.z = this.wholeZ;
    this.deck.updateMatrix();
    this.deck = this.whole = null;
  }

  reset(): void {
    this.heal();
    for (const f of this.fallers) f.live = false;
    this.figures.count = 0;
    this.figures.visible = false;
  }

  private columns(plan: BreakPlan): number[] {
    const h = plan.half;
    return plan.lanes === 3
      ? [-h, -5, -3.9, -1.95, 0, 1.95, 3.9, 5, h]
      : [-h, -3.6, -2.7, -1.35, 0, 1.35, 2.7, 3.6, h];
  }

  private layStones(plan: BreakPlan): void {
    const cols = this.columns(plan);
    const row = plan.length / ROWS;
    for (let r = 0; r <= ROWS; r++) {
      for (let c = 0; c <= COLS; c++) {
        const i = r * (COLS + 1) + c;
        const outer = c === 0 || c === COLS;
        this.gridX[i] = cols[c] + (outer ? 0 : (Math.random() - 0.5) * 0.62);
        this.gridS[i] = r * row + (Math.random() - 0.5) * (r === 0 || r === ROWS ? 0.9 : 0.75) * Math.min(1, row / 1.6);
      }
    }
    for (let i = 0; i < ROWS * COLS; i++) {
      this.fallAt[i] = NEVER;
      this.loose[i] = Math.random();
      this.sink[i] = Math.random();
      this.spin[i * 3] = (Math.random() - 0.5) * 5;
      this.spin[i * 3 + 1] = (Math.random() - 0.5) * 2;
      this.spin[i * 3 + 2] = (Math.random() - 0.5) * 5;
    }
    this.uv.needsUpdate = true;
  }

  /** The sound deck on both sides of the section, meeting it along the same ragged line. */
  private laySlabs(plan: BreakPlan, u: number): void {
    const p = this.position.array, n = this.normal.array, t = this.uv.array;
    const half = plan.half;
    let v = 0;
    const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
      p[v * 3] = x; p[v * 3 + 1] = y - DECK_Y; p[v * 3 + 2] = z - this.wholeZ;
      n[v * 3] = nx; n[v * 3 + 1] = ny; n[v * 3 + 2] = nz;
      t[v * 2] = x / (half * 2) + 0.5;
      t[v * 2 + 1] = (NEAR - z - y) / DECK_LENGTH;
      v++;
    };
    for (const near of [true, false]) {
      const line = (near ? 0 : ROWS) * (COLS + 1);
      for (let c = 0; c < COLS; c++) {
        const x0 = this.gridX[line + c], x1 = this.gridX[line + c + 1];
        const z0 = u - this.gridS[line + c], z1 = u - this.gridS[line + c + 1];
        if (near) {
          put(x0, 0, NEAR, 0, 1, 0); put(x1, 0, NEAR, 0, 1, 0); put(x1, 0, z1, 0, 1, 0); put(x0, 0, z0, 0, 1, 0);
          put(x1, -THICK, z1, 0, 0, -1); put(x0, -THICK, z0, 0, 0, -1); put(x0, 0, z0, 0, 0, -1); put(x1, 0, z1, 0, 0, -1);
        } else {
          put(x0, 0, z0, 0, 1, 0); put(x1, 0, z1, 0, 1, 0); put(x1, 0, FAR, 0, 1, 0); put(x0, 0, FAR, 0, 1, 0);
          put(x0, -THICK, z0, 0, 0, 1); put(x1, -THICK, z1, 0, 0, 1); put(x1, 0, z1, 0, 0, 1); put(x0, 0, z0, 0, 0, 1);
        }
      }
      const a = near ? NEAR : u - plan.length, b = near ? u : FAR;
      put(-half, -THICK, b, -1, 0, 0); put(-half, -THICK, a, -1, 0, 0); put(-half, 0, a, -1, 0, 0); put(-half, 0, b, -1, 0, 0);
      put(half, -THICK, a, 1, 0, 0); put(half, -THICK, b, 1, 0, 0); put(half, 0, b, 1, 0, 0); put(half, 0, a, 1, 0, 0);
    }
    for (let i = 0; i < ROWS * COLS; i++) {
      for (let k = 0; k < CELL_VERTS; k++, v++) {
        const face = Math.floor(k / 4), at = FACES[k];
        const g = this.cornerIndex(i, at % 4);
        const deep = at > 3 ? THICK : 0;
        for (let d = 0; d < 3; d++) n[v * 3 + d] = FACE_NORMALS[face * 3 + d];
        t[v * 2] = this.gridX[g] / (half * 2) + 0.5 + (face === 3 || face === 5 ? deep / (half * 2) : 0);
        t[v * 2 + 1] = (NEAR - (u - this.gridS[g]) + (face === 2 || face === 4 ? deep : 0)) / DECK_LENGTH;
      }
    }
    this.normal.needsUpdate = this.uv.needsUpdate = true;
  }

  /** Lattice point of one top corner: near left, near right, far right, far left. */
  private cornerIndex(cell: number, corner: number): number {
    const r = Math.floor(cell / COLS) + (corner > 1 ? 1 : 0);
    const c = (cell % COLS) + (corner === 1 || corner === 2 ? 1 : 0);
    return r * (COLS + 1) + c;
  }

  /** Drops every stone `goes` picks, rippling away from the squad. */
  crumble(run: BreakRun, now: number, spread: number, goes: (x: number, s: number) => boolean, share = 1): void {
    const cols = this.columns(run.plan);
    const row = run.plan.length / ROWS;
    for (let i = 0; i < ROWS * COLS; i++) {
      const c = i % COLS, s = (Math.floor(i / COLS) + 0.5) * row;
      if (this.fallAt[i] !== NEVER || !goes((cols[c] + cols[c + 1]) / 2, s) || (share < 1 && this.loose[i] > share)) continue;
      this.fallAt[i] = now + s * spread + this.sink[i] * 0.22;
    }
  }

  /** Moves the deck with the bridge and works every stone. `strain` is 0 for sound, 1 for about to go. */
  pose(run: BreakRun, now: number, strain: number, tremble: boolean): void {
    const deck = this.deck;
    if (!deck) return;
    const { plan, u } = run;
    deck.position.z = this.wholeZ + u - this.from;
    deck.updateMatrix();
    const p = this.position.array, n = this.normal.array, k = this.corner;
    const part = this.parting(run);
    let v = SLAB_VERTS * 2;
    let turned = false;
    for (let i = 0; i < ROWS * COLS; i++, v += CELL_VERTS) {
      const at = this.fallAt[i];
      const t = now - at;
      const fell = t > 0 ? -GRAVITY * 0.5 * t * t : 0;
      if (fell < LOST) {
        // Fold a stone that is out of sight into a point
        for (let j = v * 3; j < (v + CELL_VERTS) * 3; j++) p[j] = 0;
        for (let j = v * 3 + 1; j < (v + CELL_VERTS) * 3; j += 3) p[j] = -60;
        continue;
      }
      let cx = 0, cs = 0;
      for (let c = 0; c < 4; c++) {
        const g = this.cornerIndex(i, c);
        cx += this.gridX[g] / 4;
        cs += this.gridS[g] / 4;
      }
      const weak = this.weak(run, cx, cs) * strain;
      const crack = 1 - weak * (0.08 + 0.1 * this.loose[i]);
      const shake = tremble && t <= 0 ? weak * 0.05 * Math.sin(now * 43 + i * 1.7) : 0;
      const down = -weak * weak * 0.42 * this.sink[i] + shake;
      const push = part * Math.sign(cx) * this.held(plan, cs);
      const sag = -Math.abs(push) * 0.9;
      for (let c = 0; c < 4; c++) {
        const g = this.cornerIndex(i, c);
        const gs = this.gridS[g];
        const x = cx + (this.gridX[g] - cx) * crack;
        const s = cs + (gs - cs) * crack;
        const y = down + sag * (1 - Math.abs(x) / plan.half) + slope(plan, u, gs) * (x + plan.side * plan.half);
        k[c * 3] = x + push + sway(plan, u, gs);
        k[c * 3 + 1] = y;
        k[c * 3 + 2] = this.from - s;
        // Stones narrow toward the bottom, like something quarried
        k[c * 3 + 12] = k[c * 3] + (cx - x) * 0.14;
        k[c * 3 + 13] = y - THICK * (0.8 + 0.35 * this.sink[i]);
        k[c * 3 + 14] = k[c * 3 + 2] + (s - cs) * 0.14;
      }
      if (t > 0) {
        this.euler.set(this.spin[i * 3] * t, this.spin[i * 3 + 1] * t, this.spin[i * 3 + 2] * t);
        const m = this.turn.makeRotationFromEuler(this.euler).elements;
        const mx = cx + push + sway(plan, u, cs), my = k[1] - THICK / 2, mz = this.from - cs;
        for (let c = 0; c < 24; c += 3) {
          const x = k[c] - mx, y = k[c + 1] - my, z = k[c + 2] - mz;
          k[c] = mx + m[0] * x + m[4] * y + m[8] * z;
          k[c + 1] = my + m[1] * x + m[5] * y + m[9] * z + fell;
          k[c + 2] = mz + m[2] * x + m[6] * y + m[10] * z;
        }
        for (let q = 0; q < CELL_VERTS; q++) {
          const f = Math.floor(q / 4) * 3, j = (v + q) * 3;
          const x = FACE_NORMALS[f], y = FACE_NORMALS[f + 1], z = FACE_NORMALS[f + 2];
          n[j] = m[0] * x + m[4] * y + m[8] * z;
          n[j + 1] = m[1] * x + m[5] * y + m[9] * z;
          n[j + 2] = m[2] * x + m[6] * y + m[10] * z;
        }
        turned = true;
      }
      for (let q = 0; q < CELL_VERTS; q++) {
        const c = FACES[q] * 3, j = (v + q) * 3;
        p[j] = k[c];
        p[j + 1] = k[c + 1] - DECK_Y;
        p[j + 2] = k[c + 2] - this.wholeZ;
      }
    }
    this.position.needsUpdate = true;
    if (turned) this.normal.needsUpdate = true;
  }

  /** Metres each half of a split has moved away from the other. */
  parting(run: BreakRun): number {
    const { plan, u } = run;
    if (plan.kind !== 'split') return 0;
    return 0.34 * smooth((u - plan.warnAt - 3) / (plan.openAt - plan.warnAt));
  }

  private held(plan: BreakPlan, s: number): number {
    return smooth(s / 5) * smooth((plan.length - s) / 5);
  }

  /** How much of the strain a stone at this spot shows. */
  private weak(run: BreakRun, x: number, s: number): number {
    const { plan } = run;
    if (plan.kind === 'collapse') return plan.side * (x - plan.edge) > 0 ? 1 : 0;
    if (plan.kind === 'split') return (run.loser ? (run.loser * x > 0 ? 1 : 0.25) : 0.75) * this.held(plan, s);
    if (plan.kind === 'swing') return Math.abs(x) > plan.edge ? 1 : 0.4 * this.held(plan, s);
    return (0.25 + 0.6 * smooth((plan.side * x) / plan.half)) * this.held(plan, s) * lean(plan, run.u);
  }

  // --- Markings -------------------------------------------------------------

  /** One flat quad on the deck, bent the way the deck is. Corners are (x, s). */
  private mark(run: BreakRun, ax: number, as: number, bx: number, bs: number, cx: number, cs: number, dx: number, ds: number, color: THREE.Color, alpha: number, lift = 0.06, half = 0): void {
    if (this.drawn >= MARKS) return;
    const v = this.drawn++ * 4;
    const part = half ? this.parting(run) * half : 0;
    this.flat(run, v, ax, as, lift, part); this.flat(run, v + 1, bx, bs, lift, part);
    this.flat(run, v + 2, cx, cs, lift, part); this.flat(run, v + 3, dx, ds, lift, part);
    this.tint(v, color, alpha);
  }

  private flat(run: BreakRun, i: number, x: number, s: number, lift: number, part: number): void {
    const { plan, u } = run;
    const p = this.inkAt.array;
    const push = part * this.held(plan, s);
    p[i * 3] = x + push + sway(plan, u, s);
    p[i * 3 + 1] = lift + slope(plan, u, s) * (x + plan.side * plan.half) - Math.abs(push) * 0.9 * (1 - Math.abs(x) / plan.half);
    p[i * 3 + 2] = u - s;
  }

  private hang(run: BreakRun, i: number, x: number, y: number, s: number): void {
    const p = this.inkAt.array;
    p[i * 3] = x + sway(run.plan, run.u, s); p[i * 3 + 1] = y; p[i * 3 + 2] = run.u - s;
  }

  private tint(v: number, color: THREE.Color, alpha: number): void {
    const k = this.ink.array;
    for (let i = v * 4; i < v * 4 + 16; i += 4) {
      k[i] = color.r; k[i + 1] = color.g; k[i + 2] = color.b; k[i + 3] = alpha;
    }
  }

  /** An upright quad between two points of the deck, for ropes and posts. */
  private strand(run: BreakRun, x: number, s0: number, y0: number, s1: number, y1: number, thick: number, color: THREE.Color, wide = 0): void {
    if (this.drawn >= MARKS) return;
    const v = this.drawn++ * 4;
    // Ribbons turned toward the camera, which looks down the bridge from above
    const reach = wide || thick, tip = wide ? 0 : thick;
    this.hang(run, v, x - reach, y0, s0); this.hang(run, v + 1, x + reach, y0 + tip, s0);
    this.hang(run, v + 2, x + reach, y1 + tip, s1); this.hang(run, v + 3, x - reach, y1, s1);
    this.tint(v, color, 1);
  }

  /** A lip along one line of the stone lattice: a dark cut with a bright rim, so it reads without colour. */
  private lip(run: BreakRun, col: number, toward: number, alpha: number, half = 0): void {
    for (let r = 0; r < ROWS; r++) {
      const a = r * (COLS + 1) + col, b = a + COLS + 1;
      const ax = this.gridX[a], as = this.gridS[a], bx = this.gridX[b], bs = this.gridS[b];
      this.mark(run, ax - 0.2, as, ax + 0.2, as, bx + 0.2, bs, bx - 0.2, bs, DARK, alpha * 0.85, 0.05, half);
      this.mark(run, ax + toward * 0.2, as, ax + toward * 0.42, as, bx + toward * 0.42, bs, bx + toward * 0.2, bs, RIM, alpha, 0.07, half);
    }
  }

  /** The two ends of a hole, across the bridge from column `from` to column `to`. */
  private ends(run: BreakRun, from: number, to: number, alpha: number): void {
    for (const r of [0, ROWS]) {
      const out = r === 0 ? -1 : 1;
      for (let c = from; c < to; c++) {
        const a = r * (COLS + 1) + c, b = a + 1;
        const ax = this.gridX[a], as = this.gridS[a], bx = this.gridX[b], bs = this.gridS[b];
        this.mark(run, ax, as - 0.16, bx, bs - 0.16, bx, bs + 0.16, ax, as + 0.16, DARK, alpha * 0.85, 0.05);
        this.mark(run, ax, as + out * 0.18, bx, bs + out * 0.18, bx, bs + out * 0.4, ax, as + out * 0.4, RIM, alpha, 0.07);
      }
    }
  }

  /** Arrowheads marching across the deck. `way` is -1 for left. */
  private arrows(run: BreakRun, x0: number, x1: number, way: number, now: number, alpha: number): void {
    const wide = Math.abs(x1 - x0);
    const n = Math.max(1, Math.round(wide / 2.2));
    for (let s = 3; s < run.plan.length - 2; s += 4.6) {
      for (let i = 0; i < n; i++) {
        const t = ((i + now * 1.5) % n) / n;
        const x = way > 0 ? Math.min(x0, x1) + wide * t : Math.max(x0, x1) - wide * t;
        const a = alpha * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
        for (let coat = 0; coat < 2; coat++) {
          // A dark coat under the white one keeps the arrow readable on any deck
          const g = coat ? 0 : 0.16, tip = x + way * (0.62 + g), tail = x - way * (0.18 + g);
          for (const f of [-1, 1]) {
            this.mark(run, tip, s, tip - way * (0.5 + g), s, tail - way * 0.32, s + f * (0.92 + g), tail + way * (0.2 + g), s + f * (0.92 + g), coat ? ARROW : DARK, a * (coat ? 1 : 0.7), coat ? 0.1 : 0.08);
          }
        }
      }
    }
  }

  /** Redraws the warning on the deck. */
  annotate(run: BreakRun, now: number, strain: number): void {
    this.drawn = 0;
    const { plan, u } = run;
    const alpha = Math.min(1, 0.55 + strain) * (0.82 + 0.18 * Math.sin(now * 9));
    if (plan.kind === 'collapse') {
      const col = plan.lanes === 3 ? (plan.side < 0 ? 5 : 3) : 4;
      const safe = -plan.side;
      this.lip(run, col, safe, alpha);
      this.ends(run, plan.side < 0 ? 0 : col, plan.side < 0 ? col : COLS, alpha);
      if (!run.opened) this.arrows(run, plan.side * plan.half * 0.92, plan.edge + plan.side * 0.6, safe, now, 0.95 * strain);
    } else if (plan.kind === 'split') {
      if (run.loser >= 0) this.lip(run, 4, -1, alpha, -1);
      if (run.loser <= 0) this.lip(run, 4, 1, alpha, 1);
      if (run.opened) this.ends(run, run.loser < 0 ? 0 : 4, run.loser < 0 ? 4 : COLS, alpha);
    } else if (plan.kind === 'tilt') {
      const low = plan.side * plan.half, way = -plan.side;
      const gone = 1 - smooth((u - plan.endAt) / 6);
      // Striped like the edge of a loading dock
      for (let s = 1; s < plan.length - 1.4; s += 1.4) {
        const stripe = Math.round(s / 1.4) % 2 ? HAZARD : DARK;
        this.mark(run, low, s, low + way * 1.15, s + 0.5, low + way * 1.15, s + 1.9, low, s + 1.4, stripe, alpha * gone);
      }
      this.arrows(run, low + way * 1.6, -low * 0.9, way, now, 0.75 * strain * gone);
    } else {
      this.lip(run, 2, 1, alpha);
      this.lip(run, 6, -1, alpha);
      const step = plan.length / ROWS;
      for (const side of [-1, 1]) {
        const x = side * (plan.edge + 0.1);
        for (let r = 0; r < ROWS; r++) {
          const s = r * step;
          this.strand(run, x, s, ropeHeight(r), s + step, ropeHeight(r + 1), 0.07, ROPE);
          if (r % 4 === 0) this.strand(run, x, s, -0.3, s + 0.05, 1.5, 0, POST, 0.13);
        }
      }
    }
    this.marks.geometry.setDrawRange(0, this.drawn * 6);
    this.inkAt.clearUpdateRanges();
    this.inkAt.addUpdateRange(0, this.drawn * 12);
    this.ink.clearUpdateRanges();
    this.ink.addUpdateRange(0, this.drawn * 16);
    this.inkAt.needsUpdate = this.ink.needsUpdate = true;
  }

  // --- Soldiers in the air --------------------------------------------------

  /** One soldier goes over. Blue for the squad, red for raiders. */
  tumble(x: number, z: number, push: number, raider: boolean): void {
    const i = this.cursor;
    this.cursor = (i + 1) % FIGURES;
    const f = this.fallers[i];
    f.live = true;
    f.x = x; f.y = 0.2; f.z = z;
    f.vx = push * (1 + Math.random() * 1.6); f.vy = 1.6 + Math.random() * 2; f.vz = (Math.random() - 0.5) * 2.4;
    f.age = 0;
    f.spin = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 5);
    this.figures.setColorAt(i, raider ? RAIDER : TROOPER);
    this.figures.instanceColor!.needsUpdate = true;
  }

  drop(dt: number, scroll: number): void {
    let last = 0;
    for (let i = 0; i < FIGURES; i++) {
      const f = this.fallers[i];
      if (f.live) {
        f.age += dt;
        f.vy -= GRAVITY * dt;
        f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt + scroll;
        if (f.y < LOST) f.live = false;
        else last = i + 1;
      }
      this.euler.set(f.age * f.spin, f.spin, f.age * f.spin * 0.6);
      this.scale.setScalar(f.live ? 1.25 : 0);
      this.turn.compose(this.spot.set(f.x, f.y, f.z), this.quat.setFromEuler(this.euler), this.scale);
      this.figures.setMatrixAt(i, this.turn);
    }
    this.figures.count = last;
    this.figures.visible = last > 0;
    if (last) this.figures.instanceMatrix.needsUpdate = true;
  }
}

const DARK = new THREE.Color(0x140c10);
const RIM = new THREE.Color(0xfff0b8);
const HAZARD = new THREE.Color(0xffc21a);
const ARROW = new THREE.Color(0xffffff);
const ROPE = new THREE.Color(0xe9c98c);
const POST = new THREE.Color(0x6b4526);
const TROOPER = new THREE.Color(1, 1, 1);
const RAIDER = new THREE.Color(6, 0.3, 0.12);
