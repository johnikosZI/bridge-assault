import { clamp, costs, jump } from './game.js';

export const powers = ['CHOMP!', 'CLUCK!', 'FLY!', 'SPLASH!', 'RATTLE!', 'STOMP!'];
export const jokes = ['PFFFT!', 'DUCKS!', 'DAD!', 'DONUTS!', 'BAWK!', 'PANTS!'];
const tau = Math.PI * 2;
const delta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const radius = 43;

export function playground(chase, save) {
  const toys = [];
  function place(kind, x, z, angle = 0) {
    toys.push({ kind, x, z, angle, cooldown: 0, index: toys.length });
  }
  // The first straight gives a new driver an immediate smash, launch and landing.
  place('car', -1.65, 20);
  place('car', 1.65, 17);
  place('car', -0.45, 14);
  place('ramp', 0, 7);
  place('blocks', 0, -12);
  place('mud', -8, 15);
  place('wash', -9, 3);
  place('spring', 8, 13);
  place('blocks', 10, 3);
  place('cake', -9, 26);
  place('cake', 7, -14);
  place('cake', 32, 8);
  place('cake', -21, -3);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * tau) / 6,
      x = 30 * Math.sin(a),
      z = -30 * Math.cos(a);
    place(['wash', 'mud', 'ramp', 'spring', 'blocks', 'mud'][i], x, z, a);
    if (i === 2) continue; // Keep the grid and its approach clear.
    const b = a + 0.524;
    for (let j = -1; j <= 1; j++)
      place(
        'car',
        29 * Math.sin(b) + 3 * j * Math.cos(b),
        -29 * Math.cos(b) + 3 * j * Math.sin(b),
        b + Math.PI / 2,
      );
    if (i !== 5) place(['ramp', 'blocks', 'wash', 'spring', 'ramp'][i], 18 * Math.sin(b), -18 * Math.cos(b), b);
  }
  const locked = costs.findIndex((n) => n > save.stars);
  const rival = chase
    ? {
        x: 0,
        z: 24,
        monster: locked < 0 ? (save.monster + 1) % costs.length : locked,
        time: 0,
        slow: 0,
        caught: false,
        tagged: false,
        wheels: 0,
        dash: 0,
      }
    : null;
  return {
    x: 0,
    z: 27,
    yaw: 0,
    turn: 0,
    target: null,
    toys,
    rival,
    airtime: 0,
    trick: 0,
    dirt: 0,
    wash: 0,
    clock: 0,
    debris: [],
    wave: 0,
    flightLength: 0,
    nextRoll: false,
  };
}

export function tease(park) {
  const r = park?.rival;
  if (!r || r.caught) return;
  r.tagged = true;
  r.slow = 2.5;
}

export function launch(ride, velocity = 10) {
  if (!jump(ride)) return false;
  ride.lift = velocity;
  const p = ride.park;
  p.airtime = 0;
  p.flightLength = (2 * velocity) / 24;
  p.trick = velocity > 12 ? (p.nextRoll ? 2 : 1) : 0;
  if (p.trick) p.nextRoll = !p.nextRoll;
  return true;
}

function smash(park, toy, style, emit) {
  toy.cooldown = 7;
  toy.style = style;
  const n = toy.kind === 'blocks' ? 14 : toy.kind === 'cake' ? 9 : 5;
  for (let i = 0; i < n; i++) {
    const angle = i * 2.4 + park.clock;
    park.debris.push({
      x: toy.x,
      y: 1,
      z: toy.z,
      age: 0,
      dx: Math.sin(angle) * (3 + (i % 6)),
      dz: Math.cos(angle) * 6,
      dy: 5 + (i % 7),
      style,
      i,
    });
  }
  if (park.debris.length > 96) park.debris.splice(0, park.debris.length - 96);
  emit('crush', toy);
}

export function activate(ride, monster, emit) {
  const p = ride.park;
  ride.power = monster;
  ride.powerTime = 3.4;
  tease(p);
  if (!p) return;
  p.aim = null;
  if (monster === 5) {
    if (!ride.height) launch(ride, 12);
    else ride.lift = -16;
  }
  if (monster === 4) p.wave = 1;
  if (monster === 3) {
    p.dirt = 0;
    p.wash = 1;
  }
  if (monster === 1 || monster === 0) {
    let best,
      score = Infinity;
    for (const t of p.toys) {
      if (t.cooldown || !['blocks', 'cake', 'car'].includes(t.kind)) continue;
      const ahead = (t.x - p.x) * Math.sin(p.yaw) - (t.z - p.z) * Math.cos(p.yaw);
      const cost = distance(p, t) - ahead * 0.62;
      if (ahead > 0 && cost < score) {
        best = t;
        score = cost;
      }
    }
    if (best) {
      p.aim = best;
      if (monster === 1) smash(p, best, 'chicken', emit);
      else {
        p.target = best;
        p.targetUntil = p.clock + 2;
      }
    }
  }
}
function chase(p, dt, emit) {
  const r = p.rival;
  if (!r) return;
  if (r.caught) {
    const sideX = p.x + Math.cos(p.yaw) * 3.5 + Math.sin(p.yaw) * 2;
    const sideZ = p.z + Math.sin(p.yaw) * 3.5 - Math.cos(p.yaw) * 2;
    r.x += (sideX - r.x) * dt * 6;
    r.z += (sideZ - r.z) * dt * 6;
    return;
  }
  // Snatch the spare tire, waggle it in front of the truck, then race away.
  if (p.clock < 1.3) {
    r.z = 24 - 15 * Math.sin((p.clock * Math.PI) / 2.6);
    return;
  }
  const gap = distance(p, r);
  r.slow = Math.max(0, r.slow - dt);
  // The thief waits if the child explores, and slows down when tickled or roared at.
  r.dash = Math.max(0, r.dash - dt);
  const speed = r.dash > 0 ? 24 : r.slow > 0 ? 1.2 : gap > 19 ? 0 : gap < 8 ? 14 : 11;
  r.time += (dt * speed) / 16;
  r.x = 15 - 15 * Math.cos(r.time);
  r.z = 9 - 21 * Math.sin(r.time);
  if (gap < 5.3 && r.tagged && !r.dash) {
    r.wheels++;
    r.tagged = false;
    r.slow = 0;
    if (r.wheels === 3) {
      r.caught = true;
      p.target = null;
      emit('friend', r);
    } else {
      r.dash = 1;
      emit('wheel', r);
    }
  }
}

export function drivePark(ride, dt, input, emit) {
  const p = ride.park;
  if (p.trick && Math.abs(ride.lift) < 4) dt *= 0.48;
  p.clock += dt;
  p.wave = Math.max(0, p.wave - dt * 1.7);
  p.wash = Math.max(0, p.wash - dt);
  const power = ride.powerTime > 0 ? ride.power : -1;
  const big = power === 5;
  const flying = power === 2;
  const chasing = p.rival && !p.rival.caught;
  chase(p, dt, emit);
  if (input.turn) p.target = null;
  if (p.target && (distance(p, p.target) < 2.4 || p.clock > p.targetUntil)) p.target = null;
  const target = p.target || (chasing ? p.rival : null);
  let steer = input.turn;
  const range = Math.hypot(p.x, p.z);
  if (!steer && target) steer = clamp(delta(Math.atan2(target.x - p.x, p.z - target.z) - p.yaw) * 1.3, -1, 1);
  if (range > radius - 10) {
    const diff = delta(Math.atan2(-p.x, p.z) - p.yaw);
    if (Math.abs(diff) > 1.05) {
      if (!p.edgeTurn) p.edgeTurn = Math.sign(steer) || Math.sign(diff);
      steer = p.edgeTurn;
    } else p.edgeTurn = 0;
  } else p.edgeTurn = 0;
  p.turn += (steer - p.turn) * Math.min(1, dt * 9);
  p.yaw += p.turn * dt * 2.05;
  const boost = ride.joke === 0 && ride.jokeTime > 0;
  const speed = input.brake ? 0 : boost ? 24 : input.gas ? 17 : input.auto || p.target ? 12 : 0;
  ride.speed += (speed - ride.speed) * Math.min(1, dt * (input.brake ? 10 : 4));
  const d = ride.speed * dt;
  ride.distance += d;
  p.x += Math.sin(p.yaw) * d;
  p.z -= Math.cos(p.yaw) * d;
  const limit = Math.max(1, Math.hypot(p.x, p.z) / radius);
  p.x /= limit;
  p.z /= limit;
  ride.bounce *= Math.exp(-10 * dt);
  if (flying) {
    p.trick = 0;
    ride.height += (4 + Math.sin(p.clock * 5) * 0.43 - ride.height) * dt * 5;
    ride.lift = 0;
  } else if (ride.lift || ride.height) {
    p.airtime += dt;
    ride.height += ride.lift * dt;
    ride.lift -= 24 * dt;
    if (ride.height <= 0) {
      ride.lift = ride.height = 0;
      ride.bounce = 1;
      emit('land', p.trick);
      p.trick = 0;
      p.wave = 1;
    }
  }
  p.scared = false;
  for (const t of p.toys) {
    if (t.cooldown > 0) {
      t.cooldown = Math.max(0, t.cooldown - dt);
      continue;
    }
    const gap = distance(p, t);
    if ((t.kind === 'ramp' || t.kind === 'spring') && gap < 8 && gap > 3.3 && ride.speed > 3 && !ride.height) {
      const ahead = (t.x - p.x) * Math.sin(p.yaw) - (t.z - p.z) * Math.cos(p.yaw);
      if (ahead > gap * 0.85) p.scared = true;
    }
    const breakable = ['blocks', 'car', 'cake'].includes(t.kind);
    const reach = big ? 7 : power === 0 ? 6 : power === 4 ? 5 : 3.1;
    if (gap > (breakable ? reach : 3.3)) continue;
    if (breakable && (ride.height < 2 || big)) {
      smash(p, t, power === 0 ? 'bite' : power === 1 ? 'chicken' : 'bits', emit);
      ride.bounce = 0.7;
      if (p.target === t) p.target = null;
    } else if (ride.height < 0.25 && !ride.lift && !flying) {
      if (t.kind === 'spring' || t.kind === 'ramp') {
        t.cooldown = 1.6;
        launch(ride, t.kind === 'spring' ? 18 : 15);
        emit(t.kind);
      } else if (t.kind === 'wash' || t.kind === 'mud') {
        t.cooldown = 2;
        if (t.kind === 'mud') p.dirt = 1;
        else {
          p.dirt = 0;
          p.wash = 1.7;
        }
        emit(t.kind);
      }
    }
  }
  for (let i = p.debris.length - 1; i >= 0; i--) {
    const b = p.debris[i];
    b.age += dt;
    b.x += b.dx * dt;
    b.z += b.dz * dt;
    b.y += b.dy * dt;
    b.dy -= 20 * dt;
    if (b.y < 0 || b.age > 1.6) p.debris.splice(i, 1);
  }
}
