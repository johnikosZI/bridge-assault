import * as THREE from 'three';

/** Seconds a target needs without a hit before it can flash at full strength again. */
const RECOVERY = 0.6;
/** Time constant of the pulse: about 90% gone after a tenth of a second. */
const DECAY = 0.04;
/** A new pulse must be this much brighter than what is left of the last one. */
const RETRIGGER = 0.25;

/**
 * The hit pulse shared by knights, bosses, caches, kegs, turrets and pylons.
 *
 * It lights the silhouette edge and lifts the surface's own colour, so shading and paint stay
 * readable (the old flash painted the whole model one flat orange). Every pulse spends the target's
 * "freshness", which takes RECOVERY seconds to return: the first hit pops, while a constant stream of
 * hits settles into a faint shimmer instead of holding the model at full brightness.
 */
export class HitFlash {
  /** 0..1, for parts that react without a lit material (an orb swelling, a crystal glinting). */
  value = 0;
  private fresh = 1;
  private readonly uniform = { value: 0 };
  private readonly tint = { value: new THREE.Color(0xfff0d2) };

  constructor(materials: readonly THREE.Material[] = []) {
    for (const material of materials) this.attach(material);
  }

  strike(): void {
    if (this.fresh < this.value + RETRIGGER) return;
    this.value = this.fresh;
    this.fresh = 0;
  }

  update(dt: number): void {
    this.fresh = Math.min(1, this.fresh + dt / RECOVERY);
    this.value = this.value < 0.01 ? 0 : this.value * Math.exp(-dt / DECAY);
    this.uniform.value = this.value;
  }

  reset(): void {
    this.value = this.uniform.value = 0;
    this.fresh = 1;
  }

  private attach(material: THREE.Material): void {
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer);
      shader.uniforms.uHitFlash = this.uniform;
      shader.uniforms.uHitTint = this.tint;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uHitFlash;\nuniform vec3 uHitTint;')
        .replace(
          '#include <opaque_fragment>',
          `float hitRim = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
          hitRim *= hitRim * hitRim;
          // Nearly all of it is the paint's own colour, so gold stays gold and red stays red
          outgoingLight += uHitFlash * (diffuseColor.rgb * (0.35 + 1.1 * hitRim) + uHitTint * 0.3 * hitRim);
          #include <opaque_fragment>`
        );
    };
    // Same code for every target, so all of them share one program per material type
    material.customProgramCacheKey = () => `${key}|hit-flash`;
  }
}
