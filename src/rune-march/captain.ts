import * as T from 'three';
import type { Battle } from './battle.ts';
import { arrowTip, heroModel, jointNames, pivots, type Joint } from './models.ts';
import { legPose, stature } from './motion.ts';

const parent: Partial<Record<Joint, Joint>> = {
  hood: 'body',
  cape: 'body',
  hem: 'cape',
  left: 'body',
  right: 'body',
  elbow: 'right',
  bow: 'body',
  leftKnee: 'leftHip',
  leftAnkle: 'leftKnee',
  rightKnee: 'rightHip',
  rightAnkle: 'rightKnee',
};

// Only the captain needs articulated armour. Skin the existing painted mesh
// once and reuse its joints when equipment or class changes.
export class Captain {
  readonly mesh = new T.SkinnedMesh(
    heroModel(true),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  readonly joints = {} as Record<Joint, T.Bone>;
  private readonly point = new T.Vector3();

  constructor() {
    const bones = jointNames.map((name) => {
      const joint = (this.joints[name] = new T.Bone());
      joint.name = name;
      joint.position.fromArray(pivots[name]);
      const owner = parent[name];
      if (owner) {
        joint.position.sub(this.point.fromArray(pivots[owner]));
        this.joints[owner].add(joint);
      } else this.mesh.add(joint);
      return joint;
    });
    this.mesh.bind(new T.Skeleton(bones));
    this.mesh.frustumCulled = false;
  }

  dress(b: Battle) {
    this.mesh.geometry.dispose();
    this.mesh.geometry = heroModel(true, b.hero, b.gear);
    this.mesh.updateMorphTargets();
  }

  pose(b: Battle, lift: number, color: number) {
    const { motion, hero } = b;
    const { body, hood, cape, right, elbow, left, bow } = this.joints;
    const mounted = lift > 0;
    const run = mounted ? 0 : motion.run;
    const pump = mounted ? 0 : motion.pump;
    const turn = mounted ? 0 : motion.strafe;
    const attack = mounted ? 0 : motion.attack(hero, b.time);
    const recoil = motion.reaction(b.time, 'injury');
    const block = motion.reaction(b.time, 'block');
    const guard = hero === 'paladin' ? Math.max(block, Math.min(1, b.art.parry * 6)) : 0;
    const brace = hero === 'paladin' ? 1 : 0;
    this.mesh.position.set(b.x, mounted ? lift : motion.height * stature, -0.24);
    this.mesh.scale.setScalar(stature);
    this.mesh.material.color.setHex(color);
    // Keep the gaze and both hips level. The shoulders counter-rotate
    // against the leading knee while the cape follows the planted foot.
    body.rotation.set(
      -0.19 * run - 0.12 * attack + 0.31 * recoil - 0.16 * guard,
      -0.16 * turn + 0.13 * pump + (0.29 + 0.3 * brace) * attack - 0.44 * guard,
      -0.19 * turn + 0.19 * recoil,
    );
    hood.rotation.set(-body.rotation.x * 0.62, -body.rotation.y * 0.84, -body.rotation.z * 0.54);
    cape.rotation.set(-0.14 * run + 0.105 * pump - 0.07 * attack, -0.19 * pump, -0.22 * turn);

    const wave = Math.sin(motion.phase * 2 * Math.PI - 1.1);
    this.joints.hem.rotation.set(-0.19 * run + 0.18 * wave * run - 0.11 * attack, 0.24 * turn, 0.15 * turn);

    for (const side of [-1, 1]) {
      const leg = legPose(motion, side, mounted);
      const hip = side < 0 ? this.joints.leftHip : this.joints.rightHip;
      const knee = side < 0 ? this.joints.leftKnee : this.joints.rightKnee;
      const ankle = side < 0 ? this.joints.leftAnkle : this.joints.rightAnkle;
      hip.rotation.set(leg.thigh, 0, leg.spread);
      knee.rotation.x = leg.knee;
      ankle.rotation.set(leg.boot, -side * 0.08, -leg.spread);
    }

    // The firing arm and its equipment share the elbow. A mage extends
    // the free hand with the cast. A paladin braces and swings from above.
    const wind = pump * (1 - attack);
    left.rotation.set(
      (0.75 * wind + (1.24 - 0.69 * brace) * attack) * (1 - guard) - 0.29 * guard,
      0.34 * guard,
      -0.21 * attack - 0.56 * guard,
    );
    right.rotation.set(-0.65 * wind + 0.59 * attack, 0, (0.27 + 0.13 * brace) * attack);
    elbow.rotation.set(0.42 * wind - (1.46 + 0.57 * brace) * attack, 0, 0.16 * attack);
    if (hero === 'ranger') {
      const carry = run * (1 - motion.aiming(b.time));
      bow.rotation.set(-0.58 * carry + 0.13 * attack, 0.14 * carry, 0.3 * carry - 0.11 * wind - 0.21 * attack);
      this.mesh.morphTargetInfluences![0] = b.recoil;
    }
  }

  // Place the light on the animated crystal, even with a high-level item.
  tip(b: Battle) {
    const gear = b.gear.weapon;
    const length = gear ? 1.05 + gear.level * 0.006 : 0.92;
    const joint = b.hero === 'ranger' ? 'bow' : 'elbow';
    if (b.hero === 'ranger') this.point.fromArray(arrowTip);
    else if (b.hero === 'mage') this.point.set(0.585, 1.527 * length, -0.295);
    else this.point.set(0.74, 1.41 * length, -0.08);
    const origin = pivots[joint];
    this.point.x -= origin[0];
    this.point.y -= origin[1];
    this.point.z -= origin[2];
    return this.joints[joint].localToWorld(this.point);
  }
}
