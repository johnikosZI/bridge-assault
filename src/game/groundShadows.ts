import * as THREE from 'three';
import { QUALITY, type BattleScene } from './perf';

/** Shadow-only stand-ins live on this layer alone, so the game camera never draws them. */
const SHADOW_LAYER = 1;
/** Shadows lie on the deck just above its surface, and have faded out by FAR metres from the camera. */
const HEIGHT = 0.03;
const NEAR_END = 16;
const FAR = 72;
/** A low sun may not smear a knight's shadow over the lane next to it. */
const MAX_SLANT = 0.62;
/** The sun stands behind the camera, which would hide most of each shadow behind whatever casts it. */
const AWAY = 0.45;

const standInMaterial = new THREE.MeshBasicMaterial();
standInMaterial.userData.shared = true;

/** A simple shape that casts for something too detailed (or too numerous) to be drawn twice. */
export function shadowStandIn<T extends THREE.Mesh>(mesh: T): T {
  mesh.material = standInMaterial;
  mesh.layers.set(SHADOW_LAYER);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Real shadows for everything on the bridge, on phones as well as desktop.
 *
 * All of them fall on one flat deck, so no depth map is needed: casters are squashed onto the deck
 * along the sun's direction and drawn, in plain white, from the GAME camera into a small mask, and one
 * strip over the deck darkens whatever the mask covers. Overlapping shadows cannot double up, and as
 * the mask shares the screen's perspective it is as fine near the squad as it needs to be, with no
 * shadow-map texels for scrolling objects to crawl across.
 *
 * Next to a shadow map this saves the per-pixel lookups in every lit material, and the depth buffer.
 */
export class GroundShadows {
  readonly strip: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly mask = new THREE.WebGLRenderTarget(QUALITY.mobile ? 512 : 768, QUALITY.mobile ? 1024 : 1536, {
    format: THREE.RedFormat, depthBuffer: false, generateMipmaps: false,
  });
  private readonly camera = new THREE.Camera();
  private readonly squash = new THREE.Matrix4();
  private readonly pass = new THREE.Scene();
  private readonly ink = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      void main() {
        #include <begin_vertex>
        #include <project_vertex>
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(1.); }',
  });

  constructor() {
    this.pass.overrideMaterial = this.ink;
    this.pass.matrixWorldAutoUpdate = false;
    this.camera.matrixWorldAutoUpdate = false;
    this.camera.layers.set(SHADOW_LAYER);

    const plane = new THREE.PlaneGeometry(1, FAR + NEAR_END);
    plane.rotateX(-Math.PI / 2);
    plane.translate(0, HEIGHT, (NEAR_END - FAR) / 2);
    const { width, height } = this.mask;
    this.strip = new THREE.Mesh(plane, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        mask: { value: this.mask.texture },
        tint: { value: new THREE.Color() },
        soften: { value: new THREE.Vector4(1.1 / width, 0.55 / height, -0.55 / width, 1.1 / height) },
      },
      vertexShader: `
        varying vec4 place;
        varying float depth;
        void main() {
          vec4 view = modelViewMatrix * vec4(position, 1.);
          depth = -view.z;
          place = projectionMatrix * view;
          gl_Position = place;
        }`,
      fragmentShader: `
        uniform sampler2D mask;
        uniform vec3 tint;
        uniform vec4 soften;
        varying vec4 place;
        varying float depth;
        void main() {
          vec2 at = 0.5 + 0.5 * place.xy / place.w;
          float cover = texture2D(mask, at + soften.xy).r + texture2D(mask, at - soften.xy).r
            + texture2D(mask, at + soften.zw).r + texture2D(mask, at - soften.zw).r;
          // Haze lifts far shadows the way it lifts the deck under them
          float haze = depth * 0.0125;
          float fade = exp(-haze * haze) * (1. - smoothstep(${(FAR - 22).toFixed(1)}, ${FAR.toFixed(1)}, depth));
          gl_FragColor = vec4(tint, 0.15 * cover * fade);
        }`,
    }));
    this.strip.frustumCulled = false;
    // Under every blended deck marking: slam rings, hazard tape and scorch marks stay on top
    this.strip.renderOrder = -1;
  }

  /** Called as the main draw begins, once this frame's transforms are final. */
  render(renderer: THREE.WebGLRenderer, scene: BattleScene, camera: THREE.Camera, sun: THREE.Vector3, ground: THREE.Color, width: number): void {
    this.strip.scale.x = width;
    this.strip.material.uniforms.tint.value.copy(ground).multiplyScalar(0.18);

    const away = sun.z * AWAY;
    const slant = Math.min(1 / sun.y, MAX_SLANT / Math.hypot(sun.x, away));
    this.squash.set(
      1, -sun.x * slant, 0, 0,
      0, 0, 0, HEIGHT,
      0, -away * slant, 1, 0,
      0, 0, 0, 1,
    );
    this.camera.projectionMatrix.copy(camera.projectionMatrix);
    this.camera.matrixWorldInverse.multiplyMatrices(camera.matrixWorldInverse, this.squash);

    const casters = this.pass.children;
    casters.length = 0;
    for (const caster of scene.casters) {
      if (caster.matrixWorld.elements[14] < -FAR) continue;
      caster.layers.enable(SHADOW_LAYER);
      casters.push(caster);
    }
    this.draw(renderer);
  }

  /** Builds the mask's shader programs before they are first needed. */
  warmUp(renderer: THREE.WebGLRenderer): void {
    const box = new THREE.BoxGeometry();
    const crowd = shadowStandIn(new THREE.InstancedMesh(box, standInMaterial, 1));
    this.pass.children.length = 0;
    this.pass.children.push(shadowStandIn(new THREE.Mesh(box)), crowd);
    this.camera.projectionMatrix.identity();
    this.camera.matrixWorldInverse.identity();
    this.draw(renderer);
    this.pass.children.length = 0;
    crowd.dispose();
    box.dispose();
  }

  private draw(renderer: THREE.WebGLRenderer): void {
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(this.mask);
    renderer.render(this.pass, this.camera);
    renderer.setRenderTarget(previous);
  }
}
