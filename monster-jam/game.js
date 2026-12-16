export const monsters = ['Chomp', 'Cyclops', 'Vamp', 'Sea Beast', 'Bones', 'Yeti'];
export const costs = [0, 4, 12, 24, 40, 60];
export const paints = [
  '#98ee23',
  '#ff6325',
  '#ac65ff',
  '#21d4ff',
  '#ff407e',
  '#ffd82d',
  '#26edb3',
  '#ff343d',
  '#ecfaff',
  '#526180',
];
export const colors = ['Slime', 'Lava', 'Grape', 'Ice', 'Bubblegum', 'Banana', 'Mint', 'Cherry', 'Snow', 'Smoke'];
export const wheels = ['Mud', 'Hot rod', 'Frost', 'Disco'];
export const bodies = ['Pickup', 'Van', 'Buggy'];
export const tracks = [
  {
    name: 'Boo Woods',
    sky: ['#21114e', '#6837bf', '#fc8e8e'],
    hills: ['#783893', '#46215f'],
    ground: '#753999',
    road: '#49346e',
    edge: '#9c76e2',
    stripe: '#ff9644',
    turns: [0, 1, -1, 0, -1, 1, 1, -1],
    props: ['pumpkin', 'ghost', 'potty'],
    ramps: [2, 8, 12, 19],
  },
  {
    name: 'Sugar Rush',
    sky: ['#6165ef', '#fd81cc', '#fff4ae'],
    hills: ['#fb7db6', '#bd509d'],
    ground: '#fb9bbf',
    road: '#974f81',
    edge: '#fcc6cc',
    stripe: '#fc457a',
    turns: [0, -1, 1, -1, 1, 0, 0, 1],
    props: ['cake', 'jelly', 'chicken'],
    ramps: [1, 5, 10, 16, 21],
  },
  {
    name: 'Duck Lagoon',
    sky: ['#1685df', '#45e0fa', '#fffcb3'],
    hills: ['#2cb7bc', '#097d9a'],
    ground: '#26d6df',
    road: '#cb8459',
    edge: '#f9d98c',
    stripe: '#36b3eb',
    turns: [0, 1, 1, 0, -1, -1, 0, 1],
    props: ['duck', 'potty', 'fish'],
    ramps: [3, 9, 15, 20],
  },
  {
    name: 'Moon Cheese',
    sky: ['#100c33', '#283487', '#eb81ee'],
    hills: ['#8148b5', '#433488'],
    ground: '#64509f',
    road: '#353563',
    edge: '#6d7fde',
    stripe: '#3af2e8',
    turns: [0, -1, 0, 1, 0, -1, 1, -1],
    props: ['alien', 'cheese', 'chicken'],
    ramps: [1, 6, 11, 17, 22],
  },
];
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export function readSave(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {}
  const index = (key, list) => (Number.isInteger(data?.[key]) && list[data[key]] ? data[key] : 0);
  const stars = Number.isSafeInteger(data?.stars) ? Math.max(0, data.stars) : 0;
  const monster = index('monster', monsters);
  return {
    stars,
    monster: stars >= costs[monster] ? monster : 0,
    paint: index('paint', paints),
    wheel: index('wheel', wheels),
    body: index('body', bodies),
    track: index('track', tracks),
    muted: data?.muted === true,
    fps: data?.fps === true,
    mode: data?.mode === 'pedals' ? 'pedals' : 'auto',
  };
}

// Horizontal gravity stays continuous when iOS switches the sign of gamma near vertical.
export function roll(beta, gamma, angle) {
  const r = Math.PI / 180;
  return Math.cos(angle * r) * Math.sin(gamma * r) * Math.cos(beta * r) + Math.sin(angle * r) * Math.sin(beta * r);
}
export function steering(value) {
  return Math.sign(value) * clamp((Math.abs(value) - 0.045) * 4, 0, 1);
}

export const spacing = 32;
export const lap = 24 * spacing;
export function obstacle(track, i) {
  const spec = tracks[track],
    slot = i % 24;
  const x = [0, -0.58, 0.58, 0, 0.58, -0.58, 0, 0][(i + Math.floor(i / 24) * 3) % 8];
  if (spec.ramps.includes(slot)) return { kind: 'ramp', x: slot < 4 ? 0 : x * 0.66 };
  return { kind: spec.props[(i + Math.floor(i / 5)) % 3], x: i === 0 ? 0 : x };
}
export function newRide(track) {
  return {
    track,
    joke: -1,
    jokeTime: 0,
    power: -1,
    powerTime: 0,
    distance: 0,
    next: 0,
    x: 0,
    vx: 0,
    height: 0,
    lift: 0,
    speed: 0,
    bounce: 0,
  };
}
export function jump(ride, ramp = false) {
  if (ride.height > 0 || ride.lift > 0) return false;
  ride.lift = ramp ? 14 : 9;
  return true;
}
export function step(ride, dt, input, emit) {
  const power = ride.powerTime > 0 ? ride.power : -1;
  const speed = input.brake ? 0 : ride.joke === 0 && ride.jokeTime > 0 ? 39 : input.gas ? 29 : input.auto ? 21 : 0;
  ride.speed += (speed - ride.speed) * (1 - Math.exp(-dt * (input.brake ? 8 : 3)));
  const target = input.turn * 1.65 * Math.min(1, ride.speed / 6);
  ride.vx += (target - ride.vx) * (1 - Math.exp(-dt * 12));
  ride.x = clamp(ride.x + ride.vx * dt, -0.91, 0.91);
  if (Math.abs(ride.x) === 0.91) ride.vx = 0;
  const before = ride.distance;
  ride.distance += ride.speed * dt;
  ride.bounce *= Math.exp(-dt * 9);
  if (power === 2) {
    ride.height += (3.7 - ride.height) * dt * 7;
    ride.lift = 0;
  } else if (ride.lift || ride.height) {
    ride.height += ride.lift * dt;
    ride.lift -= dt * (ride.track === 3 ? 19 : 25);
    if (ride.height <= 0) {
      ride.lift = ride.height = 0;
      ride.bounce = 1;
      emit('land');
    }
  }
  if (ride.distance >= ride.next * spacing + 24) {
    const item = obstacle(ride.track, ride.next++);
    const ramp = item.kind === 'ramp';
    if (power === 1 && !ramp) item.kind = 'chicken';
    if (
      (!ramp && power >= 0 && power !== 2) ||
      (Math.abs(item.x - ride.x) <= (ramp ? 0.62 : 0.38) && ride.height < (ramp ? 0.4 : 1.5))
    ) {
      if (ramp) {
        if (jump(ride, true)) emit('ramp');
      } else {
        ride.bounce = 0.65;
        emit('smash', item);
      }
    }
  }
  if (Math.floor(ride.distance / lap) > Math.floor(before / lap)) emit('lap');
}
