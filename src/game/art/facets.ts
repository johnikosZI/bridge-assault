import * as THREE from 'three';

type Point = [number, number, number];
type Ring = [y: number, radiusX: number, radiusZ: number, color: number, offsetX?: number, offsetZ?: number];

/** Loft polygonal sections straight into one vertex buffer. Ring colours describe
 * the band above each section. Static scenery gets a baked key and cool fill. */
export class Facets {
  private positions: number[] = [];
  private colors: number[] = [];
  private ink = new THREE.Color();

  constructor(private baked = true) {}

  get vertexCount() {
    return this.positions.length / 3;
  }

  triangle(a: Point, b: Point, c: Point, color: number, light = 1, twoSided = false) {
    this.positions.push(...a, ...b, ...c);
    const { r, g, b: blue } = this.ink.setHex(color);
    for (let i = 0; i < 3; i++) this.colors.push(r * light, g * light, blue * (0.15 + light * 0.85));
    if (twoSided) {
      this.positions.push(...a, ...c, ...b);
      for (let i = 0; i < 3; i++) this.colors.push(r * light, g * light, blue * (0.15 + light * 0.85));
    }
  }

  loft(x: number, z: number, sides: number, rings: Ring[], spin = 0) {
    const step = (Math.PI * 2) / sides;
    const vertices = rings.map(([y, w, d, , dx = 0, dz = 0]) =>
      Array.from({ length: sides }, (_, i): Point => {
        const a = (i - 0.5) * step + spin;
        return [x + dx + w * Math.sin(a), y, z + dz + d * Math.cos(a)];
      }),
    );
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      const a = i * step + spin;
      const light = this.baked ? 0.46 + 0.55 * Math.max(0, Math.cos(a + 0.88)) : 1;
      for (let j = 1; j < rings.length; j++) {
        const low = vertices[j - 1],
          high = vertices[j];
        const color = rings[j - 1][3];
        if (rings[j - 1][1]) this.triangle(low[i], low[next], high[i], color, light);
        if (rings[j][1]) this.triangle(high[i], low[next], high[next], color, light);
      }
    }
    const last = rings.length - 1;
    for (let i = 1; i < sides - 1; i++) {
      if (rings[last][1])
        this.triangle(
          vertices[last][0],
          vertices[last][i],
          vertices[last][i + 1],
          rings[last][3],
          this.baked ? 1.25 : 1,
        );
      if (!this.baked) this.triangle(vertices[0][0], vertices[0][i + 1], vertices[0][i], rings[0][3]);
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
    for (let i = start * 3; i < p.length; i += 3) {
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
    for (let i = 0; i < p.length; i += 3) {
      const t = amount(p[i], p[i + 1]);
      c[i] += (r - c[i]) * t;
      c[i + 1] += (g - c[i + 1]) * t;
      c[i + 2] += (b - c[i + 2]) * t;
    }
  }

  geometry() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    if (!this.baked) geo.computeVertexNormals();
    return geo;
  }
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
