import * as THREE from 'three';
import { Facets, painted } from '../game/art/facets';
import { gateCrown } from '../game/art/regiment';
import { Phoenix } from '../game/art/phoenix';

type Marker = { at: number; kind: 'crown' | 'rock'; x: number };

const lava = 0xff4725,
  gold = 0xffbe35,
  white = 0xfffcd0;

// A broken basalt crust over an incandescent core. The crust and core roll together.
function magmaBall() {
  const b = new Facets(false);
  const shell = new THREE.IcosahedronGeometry(1.58, 1);
  const xyz = shell.attributes.position;
  const v = new THREE.Vector3(),
    mid = new THREE.Vector3();
  const shades = [0x532339, 0x2a1829, 0x923328, 0x451927, 0x792532];
  for (let i = 0; i < xyz.count; i += 3) {
    mid.set(0, 0, 0);
    for (let j = 0; j < 3; j++) mid.add(v.fromBufferAttribute(xyz, i + j));
    mid.multiplyScalar(1 / 3);
    const point = (j: number, f: number) =>
      v
        .fromBufferAttribute(xyz, i + j)
        .lerp(mid, f)
        .multiplyScalar(f ? 1.03 : 1)
        .toArray();
    b.triangle(point(0, 0), point(1, 0), point(2, 0), i % 4 ? lava : gold);
    b.triangle(point(0, 0.12), point(1, 0.12), point(2, 0.12), shades[i % 5]);
  }
  shell.dispose();
  return painted(b);
}

function trail() {
  const b = new Facets(false);
  for (let i = 0; i < 10; i++) {
    const z = i * 1.25;
    for (const s of [-1, 1]) {
      b.triangle([0, 0.055, z + 0.98], [s * 1.18, 0.055, z], [0, 0.055, z + 0.5], 0xffddbb);
      b.block(s * 2.22, 0.036, z, 0.11, 0.035, 0.83, 0xfff8ce);
    }
  }
  return painted(b);
}

function halo() {
  const b = new Facets(false);
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18,
      c = Math.sin(a),
      s = Math.cos(a);
    const u = Math.sin(a + 0.15),
      v = Math.cos(a + 0.15);
    b.triangle([c, 0, s], [u, 0, v], [c * 0.92, 0, s * 0.92], gold);
    b.triangle([u, 0, v], [u * 0.92, 0, v * 0.92], [c * 0.92, 0, s * 0.92], white);
    if (i % 3 === 0) b.gem(c, 0.12, s, 0.036, 0.36, white);
  }
  return painted(b);
}

// The rolling hazard and phoenix are reused. Telegraphs and contacts are both keyed to
// distance so a slow-motion melee can't eat a player's reaction window.
export class ForestRun {
  readonly root = new THREE.Group();
  private crown = gateCrown();
  private pedestal = halo();
  private boulder = magmaBall();
  private warning = trail();
  private ward = halo();
  private phoenix = new Phoenix();
  private flight = new THREE.Group();
  private markers: Marker[] = [];
  private cursor = 0;
  charged = false;
  smashes = 0;
  hits = 0;
  crowns = 0;
  get next() {
    return this.markers[this.cursor];
  }

  constructor() {
    this.flight.add(this.phoenix.root);
    this.root.add(this.crown, this.pedestal, this.boulder, this.warning, this.ward, this.flight);
    this.crown.scale.setScalar(1.48);
    this.crown.rotation.x = -0.44;
    this.pedestal.scale.set(1.6, 1, 1.6);
  }

  reset(random = Math.random) {
    this.charged = this.phoenix.root.visible = false;
    this.cursor = this.smashes = this.hits = this.crowns = 0;
    // Mirror pairs together. Every layout sends four rocks and two crowns
    // down each lane. The first crown always lines up with its rock.
    const lane = () => (random() < 0.5 ? -2.55 : 2.55);
    const first = lane(),
      middle = lane(),
      last = lane();
    this.markers = [
      { at: 12, kind: 'crown', x: first },
      { at: 26, kind: 'rock', x: first },
      { at: 51, kind: 'rock', x: -first },
      { at: 77, kind: 'rock', x: first },
      { at: 89, kind: 'crown', x: -first },
      { at: 136, kind: 'rock', x: -first },
      { at: 148, kind: 'crown', x: last },
      { at: 161, kind: 'rock', x: middle },
      { at: 174, kind: 'rock', x: -middle },
      { at: 201, kind: 'crown', x: -last },
      { at: 214, kind: 'rock', x: last },
      { at: 235, kind: 'rock', x: -last },
    ];
  }

  contact(distance: number, x: number) {
    const m = this.next;
    if (!m || distance < m.at) return;
    this.cursor++;
    if (m.kind === 'crown') {
      if (Math.abs(x - m.x) > 2) return;
      this.crowns++;
      this.charged = true;
      return 'crown';
    }
    if (Math.abs(x - m.x) > 2.67) return;
    if (this.charged) {
      this.charged = false;
      this.smashes++;
      this.phoenix.launch(x);
      return 'smash';
    }
    this.hits++;
    return 'hit';
  }

  frame(time: number, dt: number, distance: number, x: number) {
    const m = this.next;
    const left = m ? m.at - distance : Infinity;
    this.crown.visible = this.pedestal.visible = !!m && left < 29 && m.kind === 'crown';
    this.boulder.visible = this.warning.visible = !!m && left < 14 && m.kind === 'rock';
    if (this.crown.visible) {
      this.crown.position.set(m.x, 1.04 + 0.22 * Math.sin(time * 4.4), -m.at);
      this.crown.rotation.y = 0.33 * Math.sin(time * 2.6);
      this.pedestal.position.set(m.x, 0.1, -m.at);
      this.pedestal.rotation.y = time * 1.9;
    }
    if (this.boulder.visible) {
      const travel = left * 1.77 + 1.7;
      this.boulder.position.set(m.x, 1.54 + 0.08 * Math.sin(left * 4), -distance - travel);
      this.boulder.rotation.x = -left * 0.52;
      this.boulder.rotation.z = 0.22 * Math.cos(left);
      this.warning.position.set(m.x, 0, -distance - travel);
      this.warning.scale.z = travel / 12.5;
      this.warning.material.color
        .setHex(this.charged ? 0xffdc32 : 0xff5a46)
        .multiplyScalar(0.9 + 0.28 * Math.sin(time * 12));
    }
    this.ward.visible = this.charged;
    if (this.charged) {
      this.ward.position.set(x, 1.07, -distance);
      this.ward.rotation.y = time * 1.8;
      this.ward.scale.set(2.52, 2.4, 2.52);
    }
    this.flight.position.z = -distance;
    this.phoenix.update(dt, 5.2);
  }
}
