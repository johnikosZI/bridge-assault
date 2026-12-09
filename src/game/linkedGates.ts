import * as THREE from 'three';
import { laneToX } from './models';
import type { StageDefinition } from './types';

type Side = 'left' | 'right';
export const TRIAL_ROWS = [
  { at: 48, recruits: 'left', open: 'left', weapon: 'minigun' },
  { at: 138, recruits: 'right', open: 'right', weapon: 'spread' },
  { at: 228, recruits: 'right', open: 'left', weapon: 'minigun' },
] as const;
type TrialRow = typeof TRIAL_ROWS[number];
const CACHE_OFFSET = 18;
function otherSide(side: Side): Side { return side === 'left' ? 'right' : 'left'; }

export const LINKED_GATE_TRIAL: StageDefinition = {
  id: -1, name: 'Linked Gates Trial', subtitle: 'Shoot the lock to switch lanes.',
  biome: 'canyon', laneCount: 2, length: 272, scrollSpeed: 8, clearBonusCoins: 0,
  gates: TRIAL_ROWS.flatMap(row => Array.from({ length: 6 }, (_, i) => ({
    z: row.at + 5 + i * 2.15, lane: row.recruits, op: 'add' as const, value: 1, compact: true,
  }))),
  barrels: TRIAL_ROWS.map(row => ({
    z: row.at + CACHE_OFFSET, lane: otherSide(row.recruits), hp: 16, reward: row.weapon, coinReward: 0,
  })),
  hazards: [], obstacles: [], kegs: [], turrets: [],
  knights: [{ z: 160, lane: 'right', hp: 70, speed: 1.3, coinReward: 0 }],
  hordes: [{ z: 250, lane: 'left', count: 8, hpPerEnemy: 5, speed: 1.4, coinReward: 0 }],
  tutorial: [
    { from: 0, to: 46, title: 'SHOOT THE NUMBER', text: 'Zero opens your lane and shuts the other. Cross the open side for its reward.', focus: [] },
    { from: 91, to: 124, title: 'SWITCH IT BACK', text: 'Aim at the other lock to reverse the shutters. They latch for the last 6 m.', focus: [] },
  ],
};

function laneAt(x: number): Side { return x < 0 ? 'left' : 'right'; }

function box(parent: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function buildLane(root: THREE.Group, side: Side, reward: string) {
  const x = laneToX(side);
  const steel = new THREE.MeshStandardMaterial({ color: 0x43556a, metalness: 0.45, roughness: 0.48 });
  const amber = new THREE.MeshBasicMaterial({ color: 0xffb843 });
  const shutter = new THREE.Group();
  shutter.position.set(x, 3.05, 0);
  root.add(shutter);
  for (let i = 0; i < 4; i++) {
    box(shutter, steel, 4.0, 0.63, 0.22, 0, -0.37 - i * 0.71);
    box(shutter, amber, 3.72, 0.065, 0.05, 0, -0.54 - i * 0.71, 0.13);
  }
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map }));
  sign.position.set(x, 3.9, 0.18);
  sign.scale.set(3.9, 1.95, 1);
  root.add(sign);
  let last = '';
  function label(value: string, open: boolean) {
    if (last === value) return;
    last = value;
    const accent = open ? '#69ffda' : '#ffc564';
    ctx.fillStyle = '#101c29';
    ctx.fillRect(0, 0, 384, 192);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 384, 10);
    ctx.textAlign = 'center';
    ctx.font = 'bold 88px system-ui';
    ctx.fillText(value, 192, 99, 370);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 45px system-ui';
    ctx.fillText(reward, 192, 160, 367);
    map.needsUpdate = true;
  }
  return { shutter, label };
}

export class LinkedGateRow {
  readonly root = new THREE.Group();
  open: Side;
  crossed = false;
  cleared = false;
  private readonly lanes;
  private remaining: number;
  constructor(readonly spec: TrialRow, private readonly strength: number) {
    this.open = spec.open;
    this.remaining = strength;
    const frame = new THREE.MeshStandardMaterial({ color: 0x33485c, metalness: 0.5, roughness: 0.52 });
    for (const x of [-4.28, 0, 4.28]) box(this.root, frame, 0.24, 3.25, 0.4, x, 1.63);
    box(this.root, frame, 8.8, 0.32, 0.48, 0, 3.12);
    this.lanes = (['left', 'right'] as const).map(side => ({
      side, ...buildLane(this.root, side, side === spec.recruits ? '+1 TRAIL' : spec.weapon.toUpperCase()),
    }));
    this.root.position.z = -spec.at;
    this.update(0, 1);
  }

  update(distance: number, dt: number) {
    const z = distance - this.spec.at;
    this.root.position.z = z;
    this.root.visible = z > -90 && z < 7;
    if (!this.root.visible) return;
    for (const lane of this.lanes) {
      const open = lane.side === this.open;
      lane.label(open ? 'OPEN' : z >= -6 ? 'SHUT' : String(Math.ceil(this.remaining)), open);
      lane.shutter.scale.y = THREE.MathUtils.damp(lane.shutter.scale.y, open ? 0.045 : 1, 19, dt);
    }
  }

  // Only a shot aimed down the lane and actually hitting that same shutter works its lock.
  hit(aimX: number, hitX: number, damage: number): 'pass' | 'hit' | 'switch' {
    const z = this.root.position.z;
    if (this.crossed || z >= 0 || Math.abs(hitX) > 4.25 || laneAt(hitX) === this.open) return 'pass';
    if (z < -52 || z >= -6 || Math.abs(aimX) < 0.35 || laneAt(aimX) !== laneAt(hitX)) return 'hit';
    this.remaining -= damage;
    if (this.remaining > 0) return 'hit';
    this.open = laneAt(hitX);
    this.remaining = this.strength;
    return 'switch';
  }

  ownsReward(at: number): boolean {
    return at > this.spec.at && at <= this.spec.at + CACHE_OFFSET + 0.5;
  }

  cross(x: number) {
    this.crossed = true;
    this.cleared = laneAt(x) === this.open;
    return this.cleared;
  }
}
