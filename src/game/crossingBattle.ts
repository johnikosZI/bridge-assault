import * as THREE from 'three';
import { treasureChest } from './art/crossing';
import { FORK, ForkSteering } from './fork';
import { BREACH_Z, laneToX } from './models';
import { shadowStandIn } from './groundShadows';
import { createHpBarSprite } from './textures';
import {
  buildFormationSlots,
  getSoldierShadowGeometry,
  getDistantRaider,
  getMarchingRaider,
  getRaiderGeometry,
  getRaiderMaterials,
  poseBody,
  poseLegs,
  SOLDIER_HIP_Y,
} from './soldiers';
import type { GateSpec } from './types';
import { RALLY_POINT, WAVE_RELEASE, type Crossing } from './crossings';

/** A counted army keeps every combatant in the simulation. Only its visible ranks are posed. */
class Formation {
  readonly root = new THREE.Group();
  private readonly counter;
  private readonly body;
  private readonly legs;
  private readonly shadows;
  private readonly slots;
  private displayed = 0;
  private distant = false;
  count: number;
  passed = false;
  contactCooldown = 0;

  constructor(
    public at: number,
    readonly x: number,
    private readonly size: number,
    readonly wall: boolean,
  ) {
    this.count = size;
    const cap = Math.min(size, wall ? 84 : 32);
    const materials = getRaiderMaterials();
    this.body = new THREE.InstancedMesh(getDistantRaider(), materials.body, cap);
    this.legs = new THREE.InstancedMesh(getMarchingRaider().leg, materials.body, cap * 2);
    this.shadows = shadowStandIn(new THREE.InstancedMesh(getSoldierShadowGeometry(), undefined, cap));
    for (const mesh of [this.body, this.legs, this.shadows]) mesh.frustumCulled = false;
    this.body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.legs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.counter = createHpBarSprite(size, size);
    this.counter.sprite.position.y = wall ? 2.75 : 2.25;
    this.counter.sprite.scale.set(wall ? 4.3 : 3.2, wall ? 1.42 : 1.06, 1);
    this.root.add(this.shadows, this.body, this.legs, this.counter.sprite);
    this.slots = wall
      ? Array.from({ length: cap }, (_, i) => ({
          ox: (((i * 8) % 21) - 10 + (Math.floor(i / 21) % 2) * 0.38) * 0.56,
          oz: -Math.floor(i / 21) * 0.56,
          phase: i * 2.4,
        }))
      : buildFormationSlots(cap, 0.56, 0.48, 1.15, 1.66);
    const matrix = new THREE.Matrix4();
    this.slots.forEach(({ ox, oz }, i) => this.shadows.setMatrixAt(i, matrix.makeTranslation(ox, 0, oz)));
    this.root.visible = false;
  }

  draw(z: number, time: number) {
    this.root.position.set(this.x, 0, z);
    this.root.visible = !this.passed && this.count > 0 && z > (this.wall ? -78 : -60);
    if (!this.root.visible) return;
    const distant = z < -26;
    if (this.displayed !== this.count) this.counter.update(this.count);
    if (distant && this.distant && this.displayed === this.count) return;
    this.displayed = this.count;
    this.distant = distant;
    const drawn = Math.min(this.count, Math.ceil(this.slots.length * Math.sqrt(this.count / this.size)));
    const geo = this.wall || z < -11 ? getMarchingRaider() : getRaiderGeometry();
    this.body.geometry = distant ? getDistantRaider() : geo.body;
    this.legs.geometry = geo.leg;
    this.body.count = drawn;
    this.legs.visible = this.shadows.visible = !distant;
    this.legs.count = 2 * drawn;
    this.shadows.count = drawn;
    for (let i = 0; i < drawn; i++) {
      const { ox, oz, phase } = this.slots[i];
      const swing = distant ? 0 : Math.sin(time * 9.5 + phase) * (this.wall ? 0.72 : 0.32);
      const y = SOLDIER_HIP_Y + 0.04 * Math.abs(swing);
      poseBody(this.body, i, ox, y, oz, 0.1, swing * 0.14, swing * 0.07, 1);
      if (!distant) poseLegs(this.legs, i, ox, y, oz, swing, 1);
    }
    this.body.instanceMatrix.needsUpdate = true;
    if (!distant) this.legs.instanceMatrix.needsUpdate = true;
  }
}

export class CrossingBattle {
  readonly root = new THREE.Group();
  private readonly guards: Formation[];
  private readonly relief: Formation[];
  private readonly wave: Formation;
  private readonly breaches: Formation[] = [];
  private readonly chest;
  private readonly tracers: THREE.InstancedMesh;
  private readonly tracerTransform = new THREE.Object3D();
  private volley = 0;
  private opening = 0;
  private pushStart = RALLY_POINT;
  halfWidth = 1;
  leg: 'outbound' | 'retreat' | 'push' = 'outbound';
  formationX = 0;
  readonly fork: ForkSteering;

  constructor(readonly course: Crossing) {
    this.fork = new ForkSteering(course.guardedSide);
    this.guards = course.guards.map(([at, lane, size]) => new Formation(at, laneToX(lane, 3), size, false));
    this.relief = course.reliefGuards.map(([at, lane, size]) => new Formation(at, laneToX(lane, 3), size, false));
    this.relief.push(new Formation(course.length - 18, 0, Math.round(course.wave * 0.48), true));
    for (const guard of this.relief) guard.root.visible = false;
    this.wave = new Formation(WAVE_RELEASE + 12, 0, course.wave, true);
    this.guards.push(this.wave);
    this.chest = treasureChest(course.prize.color);
    this.chest.root.position.z = -course.length;
    this.tracers = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.055, 0.055, 1.4),
      new THREE.MeshBasicMaterial({ color: 0xffdc84 }),
      7,
    );
    this.tracers.frustumCulled = false;
    this.tracers.count = 0;
    this.root.add(this.chest.root, this.tracers, ...[...this.guards, ...this.relief].map((g) => g.root));
  }

  scrollStep(distance: number, stride: number): number {
    if (this.leg === 'retreat') return -Math.min(stride, distance - RALLY_POINT);
    const end = this.leg === 'outbound' ? WAVE_RELEASE : this.course.length - 1.8;
    return Math.min(stride, Math.max(0, end - distance));
  }

  progress(distance: number): number {
    const retreatLength = WAVE_RELEASE - RALLY_POINT;
    const total = this.course.length - 1.8 + 2 * retreatLength;
    let travelled = distance;
    if (this.leg === 'retreat') travelled = WAVE_RELEASE + (WAVE_RELEASE - distance);
    if (this.leg === 'push') {
      const atRally = 2 * WAVE_RELEASE - this.pushStart;
      const pushFraction = (distance - this.pushStart) / (this.course.length - 1.8 - this.pushStart);
      return (atRally + pushFraction * (total - atRally)) / total;
    }
    return travelled / total;
  }

  positionSquad(playerX: number, halfWidth: number, distance: number) {
    const edge = 6 - halfWidth;
    const x = THREE.MathUtils.clamp(playerX, -edge, edge);
    this.formationX = this.fork.guide(distance, x);
    this.halfWidth = halfWidth * this.spread;
  }

  get spread() {
    return 1 - 0.18 * this.fork.blend;
  }

  advance(dt: number, distance: number, troops: number, time: number) {
    let lost = 0,
      kills = 0,
      fired = false;
    this.breaches.length = 0;
    const waveBefore = this.wave.count;
    let nextGates: GateSpec[] | undefined;
    if (this.leg === 'outbound' && distance >= WAVE_RELEASE) {
      this.leg = 'retreat';
      nextGates = this.course.retreatGates;
    }
    if (this.leg !== 'outbound' && !this.wave.passed && this.wave.count > 0) {
      // The pursuing front gains on a backpedalling squad. Contact trades troops while both keep moving.
      const chaseSpeed = this.course.scrollSpeed + 0.55;
      this.wave.at -= chaseSpeed * dt;
    }
    this.volley -= dt;

    this.tracers.visible = this.volley > 0.15;
    for (const guard of this.guards) {
      if (guard.passed || !guard.count) continue;
      if (this.leg === 'push' && guard !== this.wave && guard.at - distance <= 24) guard.at -= 2.8 * dt;
      const z = distance - guard.at;
      if (guard.at === FORK.guard && this.fork.side !== this.fork.guarded) {
        // Defenders cannot shoot or breach across the ravine. They stay on their own road.
        if (z > BREACH_Z) guard.passed = true;
        guard.draw(z, time);
        continue;
      }
      if (troops <= lost) continue;
      guard.contactCooldown -= dt;
      const guardRadius = 0.18 * Math.sqrt(guard.count);
      const aligned = guard.wall || Math.abs(this.formationX - guard.x) <= this.halfWidth + guardRadius;
      if (aligned && z >= (guard === this.wave ? -12 : -24) && z < -2 && this.volley <= 0) {
        this.volley = 0.24;
        fired = true;
        const hit = Math.min(guard.count, Math.ceil((troops - lost) / (guard.wall ? 95 : 32)));
        guard.count -= hit;
        kills += hit;
        this.tracers.visible = true;
        this.tracers.count = Math.min(7, troops - lost);
        for (let i = 0; i < this.tracers.count; i++) {
          const t = (i + 0.5) / this.tracers.count;
          const x = guard.wall ? this.formationX : THREE.MathUtils.lerp(this.formationX, guard.x, t);
          this.tracerTransform.position.set(x + 0.55 * Math.sin(i * 4), 0.75, z * t);
          this.tracerTransform.updateMatrix();
          this.tracers.setMatrixAt(i, this.tracerTransform.matrix);
        }
        this.tracers.instanceMatrix.needsUpdate = true;
      }
      if (z >= -1.8 && z <= 1.8 && aligned && guard.count && guard.contactCooldown <= 0) {
        guard.contactCooldown = 0.13;
        const exchange = Math.min(3, guard.count, troops - lost);
        guard.count -= exchange;
        kills += exchange;
        lost += exchange;
      }
      if (guard.count > 0 && z > BREACH_Z) {
        guard.passed = true;
        this.breaches.push(guard);
      }
      guard.draw(z, time);
    }
    const waveBroken = waveBefore > 0 && this.wave.count === 0;
    if (this.leg === 'retreat' && (waveBroken || this.wave.passed || distance <= RALLY_POINT)) {
      this.leg = 'push';
      this.pushStart = distance;
      nextGates = this.course.finalGates.filter((gate) => gate.z > distance + 8);
      for (const guard of this.relief) if (guard.at > distance + 8) this.guards.push(guard);
    }
    this.chest.root.position.z = distance - this.course.length;
    this.chest.root.visible = this.chest.root.position.z > -85;
    if (distance >= this.course.length - 1.8) {
      this.opening += dt;
      this.chest.ammo.visible = true;
      this.chest.lid.rotation.x = -Math.min(1.85, this.opening * 2.8);
      this.chest.ammo.position.y = 0.74 + Math.min(1.6, this.opening * 1.8);
    }
    return { lost, kills, fired, breaches: this.breaches, waveBroken, nextGates, chestOpened: this.opening >= 1.15 };
  }
}
