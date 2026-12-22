import * as THREE from 'three';
import { QUALITY } from '../perf';
import { noise } from './facets';

type Clock = { value: number };
interface Weather { elapsed: Clock; travel: Clock; strength: Clock; strike: Clock }

/** Mean height of the water. Swells climb about four metres above and below it. */
export const SEA_LEVEL = -12;
/** Every world's floor is laid here. The sea stands on it. */
const FLOOR = -18;
/** Metres between rows of wave facets. The sheet slides by at most one row, so facets ride with the bridge. */
const ROW = 4;

/** A low-poly sea in one opaque draw. Displacement and the flat facet shading are both done on the GPU. */
export function stormSea(foam: THREE.CanvasTexture, length: number, { elapsed, strike }: Record<string, THREE.IUniform>) {
  const width = 170;
  const columns = QUALITY.mobile ? 30 : 38;
  const geometry = new THREE.PlaneGeometry(width, length + ROW, columns, Math.ceil(length / ROW) + 1);
  // Finer columns by the deck, where a phone sees them, and broad ones out at the edges.
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i) / (width / 2);
    position.setX(i, (0.42 * u + 0.58 * u * u * u) * (width / 2));
  }
  const material = new THREE.MeshBasicMaterial({ map: foam, toneMapped: false });
  const travel = { value: 0 }, reach = { value: length / 2 };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { elapsed, strike, travel, reach });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float elapsed, travel, reach;
        varying vec3 sea;
        float swell(vec2 q, float t) {
          float a = sin(q.y * .105 + q.x * .045 + t * .75);
          float b = sin(q.y * .19 - q.x * .17 + t * 1.15);
          float c = sin(q.y * .43 + q.x * .36 - t * 1.6);
          return 2.5 * a * (.75 + .25 * a) + 1.25 * b + .5 * c;
        }`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        transformed.y -= mod(travel, ${ROW.toFixed(1)});
        vec2 q = vec2(transformed.x, transformed.y + travel);
        // A finite stretch of sea shelves down to its neighbour's floor at both ends.
        float shore = smoothstep(0., 12., reach - abs(position.y));
        transformed.z = mix(.1, ${(SEA_LEVEL - FLOOR).toFixed(1)} + swell(q, elapsed), shore);
        // Crowd each crest forward so the swells lean into the wind.
        transformed.y -= .22 * transformed.z;
        sea = vec3(q, transformed.z);
        vMapUv = q * .052 + vec2(elapsed * .006, 0.);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float strike;
        varying vec3 sea;`)
      .replace('#include <map_fragment>', `
        vec3 facet = normalize(cross(dFdx(sea), dFdy(sea)));
        facet *= sign(facet.z);
        float light = dot(facet, normalize(vec3(-.55, -.42, .72)));
        float height = (sea.z - ${(SEA_LEVEL - FLOOR).toFixed(1)}) / 4.;
        float lace = texture2D(map, vMapUv).r;
        vec3 water = mix(vec3(.004, .036, .046), vec3(.018, .19, .2), smoothstep(-.9, .8, height));
        water *= .5 + .95 * smoothstep(.25, 1., light);
        // The storm's bronze break glances off facets that face the horizon.
        water += vec3(.2, .105, .035) * smoothstep(.9, 1., light) * smoothstep(-.2, .8, height);
        float crest = smoothstep(.36, .92, height + lace * .55 - .18);
        water = mix(water, vec3(.44, .7, .66), .82 * crest * (.35 + .65 * lace) + .1 * lace);
        diffuseColor.rgb = water * (1. + .5 * abs(strike));`);
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.onBeforeRender = () => {
    // The engine scrolls every chasm by its texture at 0.55 of walking pace. Pillars stand in
    // this one, so undo that and keep the swells under the same stones.
    travel.value = foam.offset.y * 280 / foam.repeat.y / 0.55;
  };
  return mesh;
}

/** Driving rain and its splashes, in one draw of thin quads: next to no overdraw on a phone.
 * Streaks thin out over the road, so the gates and counters behind them stay crisp. */
export function drivingRain({ elapsed, travel, strength, strike }: Weather, edge: number) {
  const rand = noise(9281);
  const drops = QUALITY.mobile ? 300 : 520, splashes = QUALITY.mobile ? 46 : 80;
  const seed: number[] = [], corner: number[] = [], index: number[] = [];
  for (let i = 0; i < drops + splashes; i++) {
    const splash = i >= drops;
    const x = splash ? (rand() * 2 - 1) * (edge - 0.3) : rand() * 44 - 22, y = rand() * 24, z = rand() * 72;
    for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      seed.push(x, y, z);
      corner.push(u, v, splash ? 1 : 0);
    }
    const n = i * 4;
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(seed, 3));
  geometry.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 3));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { elapsed, travel, strength, strike, edge: { value: edge } },
    vertexShader: `
      uniform float elapsed, travel, strength, strike, edge;
      attribute vec3 corner;
      varying vec3 grain;
      varying float ink;
      void main() {
        vec3 p = position;
        p.z = mod(position.z + travel, 72.) - 64.;
        grain = corner;
        if (corner.z < .5) {
          float pace = 27. + 7. * fract(position.x * 7.31);
          p.y = mod(position.y - elapsed * pace, 24.) - 5.;
          p.x += (p.y + 5.) * .16;
          float tall = 1.1 + 1.1 * fract(position.y * 5.7);
          float far = max(6., 20. - p.z);
          p.y += corner.y * tall;
          p.x += corner.y * tall * .16 + corner.x * (.007 + far * .00062);
          float verge = smoothstep(edge - 1.4, edge + 1.6, abs(position.x));
          ink = mix(.13, .4, verge) * smoothstep(-64., -34., p.z) * (1. - smoothstep(3., 9., p.z));
          ink *= 1. + .5 * abs(strike);
        } else {
          float beat = elapsed * 1.7 + position.y;
          float age = fract(beat);
          p.x = (fract(position.x * 3.7 + floor(beat) * .618) * 2. - 1.) * (edge - .3);
          p.y = .05;
          float size = .05 + .24 * age;
          p.x += corner.x * size;
          p.z += (corner.y - .5) * 2. * size;
          ink = .34 * (1. - age) * smoothstep(-40., -20., p.z);
        }
        ink *= strength;
        gl_Position = ink < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      varying vec3 grain;
      varying float ink;
      void main() {
        float a;
        if (grain.z < .5) a = (1. - abs(grain.x)) * smoothstep(0., .25, grain.y) * (1. - .55 * grain.y);
        else {
          float r = length(vec2(grain.x, grain.y * 2. - 1.));
          a = smoothstep(.55, .8, r) * (1. - smoothstep(.85, 1., r));
        }
        gl_FragColor = vec4(.86, .97, .95, a * ink);
      }`,
  });
  const rain = new THREE.Mesh(geometry, material);
  rain.frustumCulled = false;
  // Before the other see-through pieces, so a gate, a warning ring or a counter always covers it.
  rain.renderOrder = -5;
  return rain;
}
