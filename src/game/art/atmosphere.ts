import * as THREE from 'three';
import type { BiomeId } from '../types';
import { sound } from '../audio';
import { QUALITY } from '../perf';
import { noise } from './facets';
import { drivingRain } from './titanSea';

// Ambient motes, wind-borne debris, rolling banks and the storm's backlight.
const weather = {
  canyon:  { mote: 0xffdb92, debris: 0xffcea0, mist: 0xe99357, flash: 0xffebc7, rise: 0.8, wind: 3.6 },
  magma:   { mote: 0xff942f, debris: 0x392632, mist: 0x9d5156, flash: 0xffad54, rise: 2.9, wind: 2.4 },
  frost:   { mote: 0xecffff, debris: 0xffffff, mist: 0xe8faff, flash: 0x89e7ff, rise: -1.5, wind: 6.8 },
  toxic:   { mote: 0xceff4e, debris: 0xb6f993, mist: 0x97de67, flash: 0xc3ff99, rise: 1.2, wind: 1.7 },
  crimson: { mote: 0xffb54d, debris: 0xff6145, mist: 0xc33857, flash: 0xfe99ed, rise: 1.7, wind: 4.5 },
  hollow:  { mote: 0xb7ffd9, debris: 0x9089cf, mist: 0xa4ace8, flash: 0xd6e2ff, rise: 0.7, wind: 1.9 },
  titan:   { mote: 0xc9f2e8, debris: 0xe6fbf4, mist: 0x8fbdb5, flash: 0xffe6bd, rise: 2.4, wind: 8.2 },
  holiday: { mote: 0xffffff, debris: 0xf4f9ff, mist: 0xa9c4f0, flash: 0xfff0c4, rise: -1.5, wind: 2.6 },
};

/** One pass, even during a strike. The fork sits at the end of the buffer so it
 * costs no vertex work between storms. All distances are local to the camera. */
export function atmosphere(biome: BiomeId, edge: number) {
  const palette = weather[biome];
  const random = noise(702);
  const positions: number[] = [];
  const kinds: number[] = [];
  // Mobile TBDR GPUs are fill-rate sensitive to stacked full-screen transparent points.
  const moteLimit = QUALITY.mobile ? 150 : 296;
  const flurryStart = QUALITY.mobile ? 88 : 160;
  const mistLimit = QUALITY.mobile ? 12 : 24;
  const maxPointPx = QUALITY.mobile ? '112.' : '190.';
  for (let i = 0; i < moteLimit; i++) {
    const flurry = i >= flurryStart;
    const x = flurry ? random() * 26 - 13 : (i % 2 ? 1 : -1) * (edge + 0.9 + random() * 5);
    positions.push(x, random() * 12, random() * 64);
    kinds.push(flurry ? 1 : 0);
  }
  for (let i = 0; i < mistLimit; i++) {
    positions.push((i % 2 ? 1 : -1) * (edge + 1 + random() * 5), 1 + random() * 4, random() * 15 - 7.5);
    kinds.push(2);
  }
  const fairWeather = kinds.length;
  // Over the open sea the fork stands on the horizon, twice as far away and behind everything.
  const reach = biome === 'titan' ? 1.9 : 1, forkZ = -47 * reach;
  function bolt(path: [number, number][], branch: boolean) {
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i - 1];
      const dx = path[i][0] - x, dy = path[i][1] - y;
      const count = Math.ceil(Math.hypot(dx, dy) * 14);
      for (let k = 0; k < count; k++) {
        positions.push((x + dx * k / count) * reach, (y + dy * k / count) * reach, forkZ);
        kinds.push(branch ? 3 : 4);
      }
      positions.push(x * reach, y * reach, forkZ);
      kinds.push(5);
    }
  }
  bolt([[11, 16], [9, 12], [10, 12.2], [8.3, 9], [9.3, 9.3], [8, 7.6], [8.5, 7.7], [7.1, 3.5], [7.7, 3.9], [6.9, 0]], false);
  bolt([[9.3, 9.3], [10.7, 8.3], [10.4, 7.8], [12, 6.6], [12.6, 4]], true);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('kind', new THREE.Float32BufferAttribute(kinds, 1));
  const storm = kinds.length;
  geometry.setDrawRange(0, fairWeather);
  const uniforms = {
    elapsed: { value: 0 }, travel: { value: 0 }, size: { value: 1 }, strength: { value: 1 },
    rise: { value: palette.rise }, wind: { value: palette.wind }, edge: { value: edge },
    // All colours are flat and rendered straight to the sRGB canvas. Convert once, off the GPU.
    tint: { value: new THREE.Color(palette.mote).convertLinearToSRGB() },
    debris: { value: new THREE.Color(palette.debris).convertLinearToSRGB() },
    mist: { value: new THREE.Color(palette.mist).convertLinearToSRGB() },
    flash: { value: new THREE.Color(palette.flash).convertLinearToSRGB() },
    front: { value: -56 }, strike: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      uniform float elapsed, travel, size, strength, rise, wind, edge, front, strike;
      uniform vec3 tint, debris, mist, flash;
      attribute float kind;
      varying vec4 ink;
      varying float stretch;
      void main() {
        float phase = position.z * 0.83;
        vec3 p = position;
        float diameter;
        stretch = 1.;
        if (kind < 1.5) {
          p.z = mod(position.z + travel, 64.) - 56.;
          float gust = 1. - smoothstep(0., 17., abs(p.z - front));
          float sway = sin(elapsed + phase);
          if (kind < 0.5) {
            p.x += (0.46 + gust) * sway;
            p.y = mod(position.y + elapsed * rise, 12.) - 5.;
            diameter = 0.92 + 0.3 * sway;
            ink = vec4(tint, 0.75 + 0.25 * sin(2. * elapsed + phase));
          } else {
            // Flurries cross the road only at the edge of an approaching bank.
            p.x = mod(position.x + elapsed * wind, 26.) - 13.;
            p.y = mod(position.y - elapsed * (0.9 + wind * 0.22), 12.) - 2. + sway * 0.55;
            float verge = smoothstep(edge - 1., edge + 1., abs(p.x));
            diameter = 1.7 + 0.59 * sway;
            ink = vec4(debris, (0.31 + 0.66 * verge) * (0.15 * verge + gust));
            ink.a *= 1. - smoothstep(11., 13., abs(p.x));
          }
          ink.a *= (1. - smoothstep(3., 6., abs(p.y - 1.))) * smoothstep(-56., -30., p.z);
        } else if (kind < 2.5) {
          p.z += front;
          p.x += 1.2 * sin(elapsed * 0.84 + phase);
          p.y += 0.65 * sin(elapsed + phase);
          diameter = 47. + 9. * sin(phase);
          stretch = 2.4;
          ink = vec4(mix(mist, flash, abs(strike) * 0.76), 0.32 + 0.24 * abs(strike));
          ink.a *= smoothstep(-55., -38., p.z) * (1. - smoothstep(-14., -2., p.z));
        } else {
          p.x *= sign(strike);
          diameter = (kind > 4.5 ? 25. : kind > 3.5 ? 2.7 : 1.6) * ${reach.toFixed(1)};
          ink = kind > 4.5 ? vec4(flash, 0.35) : vec4(mix(flash, vec3(1.), 0.72), 1.);
          ink.a *= abs(strike);
        }
        ink.a *= strength;
        if (ink.a < 0.005) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          return;
        }
        vec4 view = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(size * diameter / -view.z, 1., ${maxPointPx});
      }`,
    fragmentShader: `
      varying vec4 ink;
      varying float stretch;
      void main() {
        vec2 p = 2. * gl_PointCoord - 1.;
        p.y *= stretch;
        float r2 = dot(p, p);
        if (r2 >= 1.0) discard;
        float a = 1. - r2;
        gl_FragColor = vec4(ink.rgb, ink.a * a * a);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const gale = biome === 'titan';
  if (gale) points.add(drivingRain(uniforms, edge));
  let last = 0;
  return Object.assign(points, {
    advance(time: number, travel: number, height: number) {
      // Alternate sides. The distant fork briefly lights the front before it rolls past.
      const cycle = time % 28;
      const age = cycle % 14;
      let light = Math.max(0, 1 - Math.abs(age - 3.2) * 5);
      uniforms.elapsed.value = time;
      uniforms.travel.value = travel;
      uniforms.size.value = height * 0.14;
      uniforms.front.value = age * 5 - 60;
      uniforms.strike.value = cycle < 14 ? light : -light;
      if (gale) {
        // One soft swell of light every half minute, never a strobe. Thunder follows, and between
        // strikes something very large calls from under the bridge.
        const calm = time % 30;
        const swell = Math.max(0, 1 - Math.abs(calm - 3.2) * 2.4);
        light = 0.6 * swell * swell * (3 - 2 * swell);
        uniforms.strike.value = time % 60 < 30 ? light : -light;
        if (last < 4.4 && calm >= 4.4 && calm < 5) sound.playThunder();
        if (last < 19 && calm >= 19 && calm < 20) sound.playDeepCall();
        last = calm;
      }
      geometry.setDrawRange(0, light > 0 ? storm : fairWeather);
    },
  });
}
