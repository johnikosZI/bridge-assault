import * as THREE from 'three';
import { bridgeEnvironmentSteps, disposeObject3D, type BridgeEnvironment } from './models';
import { noise } from './art/facets';
import { finish, runSlice, type Pause } from './slices';
import type { BiomeId } from './types';

/** Main-thread time a frame may already use and still take on a piece of the next world. */
const ROOM_MS = 6;
/** A phone that never has that much room still gets one piece per this many frames. */
const MAX_WAIT_FRAMES = 12;
/** Small build steps share a frame until this much time has gone. */
const SLICE_MS = 1.5;
const TITLE_LINK_MS = 4;
/** Behind every camera the game uses: drawn there, an object is clipped but still uploaded. */
const OFFSTAGE_Z = 400;

/** WebGLProgram methods missing from the type definitions. */
interface Program {
  isReady(): boolean;
  getUniforms(): unknown;
}

function programs(renderer: THREE.WebGLRenderer): Program[] {
  return (renderer.info.programs ?? []) as unknown as Program[];
}

/**
 * Finishes shaders before the frame that needs them.
 *
 * compile() only queues the work. The driver still stalls on a program's first use to link it and read back its
 * uniforms, and again on its first draw to build the pipeline. Links are collected on the title screen, a few
 * milliseconds at a time. The first draws happen inside the tap that starts a run.
 */
export class ShaderRehearsal {
  private cursor = 0;
  private drawn = 0;
  private readonly stage = new THREE.Group();

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera,
  ) {
    this.stage.position.z = OFFSTAGE_Z;
  }

  /** One title-screen tick. */
  prepare(): void {
    const list = programs(this.renderer);
    if (this.cursor >= list.length) return;
    const start = performance.now();
    while (this.cursor < list.length && list[this.cursor].isReady()) {
      list[this.cursor++].getUniforms();
      if (performance.now() - start > TITLE_LINK_MS) return;
    }
  }

  /** Links whatever is left, for a run whose opening covers its first draws. */
  link(): void {
    for (const program of programs(this.renderer)) program.getUniforms();
  }

  /** Draws every stand-in and hidden set piece once, then the opening frame over the top. */
  run(keepers: readonly THREE.Object3D[]): void {
    this.link();
    if (this.drawn < keepers.length) {
      this.stage.add(...keepers.slice(this.drawn));
      this.scene.add(this.stage);
      const hidden: THREE.Object3D[] = [], culled: THREE.Object3D[] = [];
      this.scene.traverse((object) => {
        if (!object.visible) hidden.push(object);
        if (object.frustumCulled) culled.push(object);
        object.visible = true;
        object.frustumCulled = false;
      });
      // One pixel is enough to build the pipelines
      this.renderer.setScissor(0, 0, 1, 1);
      this.renderer.setScissorTest(true);
      this.renderer.render(this.scene, this.camera);
      this.renderer.setScissorTest(false);
      for (const object of hidden) object.visible = false;
      for (const object of culled) object.frustumCulled = true;
      this.scene.remove(this.stage);
      this.stage.clear();
      this.drawn = keepers.length;
    }
    this.renderer.render(this.scene, this.camera);
  }
}

/**
 * Builds the next Endless world while the current one is still in play, a slice per frame: canvases, spans,
 * texture uploads, shaders, then geometry uploads. take() hands it over, finishing whatever is left.
 */
export class WorldStager {
  private biome: BiomeId | null = null;
  private laneCount: 2 | 3 = 2;
  private work: Generator<Pause, void, void> | null = null;
  private env: BridgeEnvironment | null = null;
  private waited = 0;
  /** Finishing now: a driver may only report progress between tasks, so don't wait for it. */
  private rushing = false;
  private readonly random = noise(9176);
  private readonly stage = new THREE.Group();

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera,
    private readonly warmUp: (biome: BiomeId) => void,
  ) {
    this.stage.position.z = OFFSTAGE_Z;
  }

  /** Starts on this world, or adds the next piece when the last frame left room for it. */
  advance(biome: BiomeId, laneCount: 2 | 3, busyMs: number): void {
    if (this.biome !== biome || this.laneCount !== laneCount) {
      this.clear();
      this.biome = biome;
      this.laneCount = laneCount;
      this.work = this.build(biome, laneCount);
    }
    if (!this.work || (busyMs > ROOM_MS && ++this.waited < MAX_WAIT_FRAMES)) return;
    this.waited = 0;
    const { work } = this;
    if (this.aside(() => runSlice(work, SLICE_MS))) this.work = null;
  }

  /** The staged world, if it is this one. The caller owns it from here. */
  take(biome: BiomeId, laneCount: 2 | 3): BridgeEnvironment | null {
    if (this.biome !== biome || this.laneCount !== laneCount) return null;
    this.rushing = true;
    const { work } = this;
    if (work) this.aside(() => finish(work));
    this.rushing = false;
    const env = this.env;
    this.work = this.env = this.biome = null;
    return env;
  }

  /** Drops an unfinished or unused world. */
  clear(): void {
    this.work?.return();
    if (this.env) disposeObject3D(this.env.root);
    this.work = this.env = this.biome = null;
  }

  /**
   * Painting draws random numbers, and three.js names every new object with some. How many fall in a frame depends
   * on the device, so they come from a stream of their own: a fight must not play out differently for it.
   */
  private aside<T>(build: () => T): T {
    const { random } = Math;
    Math.random = this.random;
    try {
      return build();
    } finally {
      Math.random = random;
    }
  }

  private *build(biome: BiomeId, laneCount: 2 | 3): Generator<Pause, void, void> {
    // Nothing reaches the GPU until the world is complete, so abandoning it before then needs no cleanup
    const { root } = this.env = yield* bridgeEnvironmentSteps(biome, laneCount);

    const textures = new Set<THREE.Texture>();
    root.traverse((child) => {
      const material = (child as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      for (const m of Array.isArray(material) ? material : material ? [material] : []) {
        for (const value of Object.values(m)) if (value instanceof THREE.Texture) textures.add(value);
      }
    });
    for (const texture of textures) {
      yield 'frame';
      this.renderer.initTexture(texture);
      yield 'frame';
    }

    // The world in play still holds most of these programs, so few are new
    this.renderer.compile(root, this.camera, this.scene);
    yield 'frame';
    this.warmUp(biome);
    yield 'frame';
    for (const program of [...programs(this.renderer)]) {
      while (!this.rushing && !program.isReady()) yield 'frame';
      program.getUniforms();
      yield;
    }

    // Three uploads geometry only when it draws it
    const pieces = root.children.filter((child) => child.visible);
    const culled: THREE.Object3D[] = [];
    root.traverse((child) => {
      if (child.frustumCulled) culled.push(child);
      child.frustumCulled = false;
    });
    for (const piece of pieces) piece.visible = false;
    this.stage.add(root);
    this.scene.add(this.stage);
    try {
      for (const piece of pieces) {
        piece.visible = true;
        yield 'frame';
        piece.visible = false;
      }
    } finally {
      for (const piece of pieces) piece.visible = true;
      for (const child of culled) child.frustumCulled = true;
      this.scene.remove(this.stage);
      this.stage.remove(root);
    }
  }
}
