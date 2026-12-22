import * as THREE from 'three';

type Point = [number, number, number];
type Ring = [y: number, radiusX: number, radiusZ: number, color: number, offsetX?: number, offsetZ?: number];

// One loft's section points, reused: thousands of small arrays per world would keep the garbage collector busy
let points = new Float64Array(1536);

/** Loft polygonal sections straight into one vertex buffer. Ring colours describe
 * the band above each section. Static scenery gets a baked key and cool fill. */
export class Facets {
  private positions = new Float32Array(3072);
  private colors = new Float32Array(3072);
  private size = 0;
  private ink = new THREE.Color();

  constructor(private baked = true) {}

  get vertexCount() {
    return this.size / 3;
  }

  triangle(a: Point, b: Point, c: Point, color: number, light = 1, twoSided = false) {
    this.tint(color, light);
    this.vertex(a[0], a[1], a[2]);
    this.vertex(b[0], b[1], b[2]);
    this.vertex(c[0], c[1], c[2]);
    if (!twoSided) return;
    this.vertex(a[0], a[1], a[2]);
    this.vertex(c[0], c[1], c[2]);
    this.vertex(b[0], b[1], b[2]);
  }

  /** The colour of the vertices that follow. */
  private tint(color: number, light: number) {
    this.ink.setHex(color);
    this.ink.r *= light;
    this.ink.g *= light;
    this.ink.b *= 0.15 + light * 0.85;
  }

  private vertex(x: number, y: number, z: number) {
    const i = this.size;
    if (i === this.positions.length) {
      this.positions = grown(this.positions);
      this.colors = grown(this.colors);
    }
    this.positions[i] = x;
    this.positions[i + 1] = y;
    this.positions[i + 2] = z;
    this.colors[i] = this.ink.r;
    this.colors[i + 1] = this.ink.g;
    this.colors[i + 2] = this.ink.b;
    this.size = i + 3;
  }

  /** Three corners by their offsets in `points`. */
  private face(a: number, b: number, c: number, color: number, light: number) {
    this.tint(color, light);
    this.vertex(points[a], points[a + 1], points[a + 2]);
    this.vertex(points[b], points[b + 1], points[b + 2]);
    this.vertex(points[c], points[c + 1], points[c + 2]);
  }

  loft(x: number, z: number, sides: number, rings: Ring[], spin = 0) {
    const step = (Math.PI * 2) / sides;
    const row = sides * 3;
    if (points.length < rings.length * row) points = new Float64Array(rings.length * row * 2);
    for (let j = 0, k = 0; j < rings.length; j++) {
      const ring = rings[j];
      for (let i = 0; i < sides; i++) {
        const a = (i - 0.5) * step + spin;
        points[k++] = x + (ring[4] ?? 0) + ring[1] * Math.sin(a);
        points[k++] = ring[0];
        points[k++] = z + (ring[5] ?? 0) + ring[2] * Math.cos(a);
      }
    }
    for (let i = 0; i < sides; i++) {
      const here = i * 3,
        next = ((i + 1) % sides) * 3;
      const a = i * step + spin;
      const light = this.baked ? 0.46 + 0.55 * Math.max(0, Math.cos(a + 0.88)) : 1;
      for (let j = 1; j < rings.length; j++) {
        const high = j * row,
          low = high - row;
        const color = rings[j - 1][3];
        if (rings[j - 1][1]) this.face(low + here, low + next, high + here, color, light);
        if (rings[j][1]) this.face(high + here, low + next, high + next, color, light);
      }
    }
    const last = rings.length - 1,
      top = last * row;
    for (let i = 1; i < sides - 1; i++) {
      if (rings[last][1]) this.face(top, top + i * 3, top + i * 3 + 3, rings[last][3], this.baked ? 1.25 : 1);
      if (!this.baked) this.face(0, i * 3 + 3, i * 3, rings[0][3], 1);
    }
  }

  block(x: number, y: number, z: number, w: number, h: number, d: number, color: number, taper = 1) {
    const u = w * Math.SQRT1_2,
      v = d * Math.SQRT1_2;
    this.loft(x, z, 4, [
      [y - h / 2, u, v, color],
      [y + h / 2, u * taper, v * taper, color],
    ]);
  }

  gem(x: number, y: number, z: number, r: number, h: number, color: number, lean = 0) {
    this.loft(x, z, 5, [
      [y - h / 2, 0, 0, color],
      [y, r, r, color],
      [y + h / 2, 0, 0, color, lean],
    ]);
  }

  /** Grow finished pieces about a footing, so one sculpt can stand at several heights. */
  stretch(start: number, x: number, y: number, z: number, wide: number, tall: number) {
    const p = this.positions;
    for (let i = start * 3; i < this.size; i += 3) {
      p[i] = x + (p[i] - x) * wide;
      if (p[i + 1] > y) p[i + 1] = y + (p[i + 1] - y) * tall;
      p[i + 2] = z + (p[i + 2] - z) * wide;
    }
  }

  /** Tip pieces lofted upright so they run forward: height becomes z, and depth becomes height below `y`. */
  lay(start: number, y = 0) {
    const p = this.positions;
    for (let i = start * 3; i < p.length; i += 3) {
      const along = p[i + 1];
      p[i + 1] = y - p[i + 2];
      p[i + 2] = along;
    }
  }

  /** Bake air into finished scenery: `amount` is how much of `color` stands before each vertex. */
  haze(color: number, amount: (x: number, y: number) => number) {
    const { r, g, b } = this.ink.setHex(color);
    const p = this.positions, c = this.colors;
    for (let i = 0; i < this.size; i += 3) {
      const t = amount(p[i], p[i + 1]);
      c[i] += (r - c[i]) * t;
      c[i + 1] += (g - c[i + 1]) * t;
      c[i + 2] += (b - c[i + 2]) * t;
    }
  }

  geometry() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions.slice(0, this.size), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors.slice(0, this.size), 3));
    if (!this.baked) geo.computeVertexNormals();
    return geo;
  }
}

function grown(from: Float32Array) {
  const to = new Float32Array(from.length * 2);
  to.set(from);
  return to;
}

/** Isolate decorative variation from gameplay randomness. */
export function noise(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function painted(b: Facets, doubleSided = true) {
  return new THREE.Mesh(
    b.geometry(),
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
      toneMapped: false,
    }),
  );
}
