import * as THREE from 'three';

/**
 * Reflections for armour, gold trim, ice and gate frames without an environment map.
 *
 * The surroundings are rebuilt in the shader from the scene's own lights: the hemisphere light gives
 * the sky, the horizon and the ground, the sun a glint, the rim light a coloured edge. Every biome,
 * stage sky and crossing blend already drives those lights, so the reflection follows the palette with
 * nothing to bake, upload or swap when the world changes.
 */
const reflection = /* glsl */ `
#if NUM_HEMI_LIGHTS > 0 && NUM_DIR_LIGHTS > 0
  {
    vec3 mView = normalize( vViewPosition );
    vec3 mRay = reflect( - mView, normal );
    float mUp = dot( mRay, hemisphereLights[ 0 ].direction );
    float mLine = mUp - 0.16;
    vec3 mWorld = mix( hemisphereLights[ 0 ].groundColor, hemisphereLights[ 0 ].skyColor, smoothstep( -0.25, 0.3, mUp ) );
    // A bright band just above the horizon is what makes a curved plate read as polished
    mWorld += hemisphereLights[ 0 ].skyColor * max( 0.0, 1.0 - 26.0 * mLine * mLine );
    float mSun = max( dot( mRay, directionalLights[ 0 ].direction ), 0.0 );
    mSun *= mSun; mSun *= mSun; mSun *= mSun;
    mWorld += directionalLights[ 0 ].color * ( mSun * 1.7 );
    float mEdge = 1.0 - max( dot( mView, normal ), 0.0 );
    mEdge *= mEdge * mEdge;
    // Mostly the metal's own colour. Enamel and ice add a little clear coat on top.
    outgoingLight += gloss.x * mWorld * ( diffuseColor.rgb * gloss.y + 0.035 + 0.16 * mEdge );
    #if NUM_DIR_LIGHTS > 1
      outgoingLight += gloss.x * mEdge * directionalLights[ 1 ].color * 0.42;
    #endif
  }
#endif
`;

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

function addReflection(shader: Shader, gloss: THREE.Vector2): void {
  shader.uniforms.gloss = { value: gloss };
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec2 gloss;')
    .replace('#include <opaque_fragment>', `${reflection}\n#include <opaque_fragment>`);
}

// Subclasses rather than an assigned hook: Material.clone() drops assigned hooks, and every enemy
// clones its armour for the hit flash.

/** Phone armour: Lambert plus the reflection. `gloss` is strength and albedo gain. */
export class GlossLambertMaterial extends THREE.MeshLambertMaterial {
  readonly gloss = new THREE.Vector2();
  override onBeforeCompile(shader: Shader): void {
    addReflection(shader, this.gloss);
  }
  override customProgramCacheKey(): string {
    return 'gloss';
  }
  override copy(source: this): this {
    super.copy(source);
    this.gloss.copy(source.gloss);
    return this;
  }
}

/** Desktop armour: PBR metal has nothing to mirror without an environment, so it gets the same one. */
export class GlossStandardMaterial extends THREE.MeshStandardMaterial {
  readonly gloss = new THREE.Vector2();
  override onBeforeCompile(shader: Shader): void {
    addReflection(shader, this.gloss);
  }
  override customProgramCacheKey(): string {
    return 'gloss';
  }
  override copy(source: this): this {
    super.copy(source);
    this.gloss.copy(source.gloss);
    return this;
  }
}

/** Matte surfaces (rock, timber, cloth) and textured ones (the deck fills half the screen) stay plain. */
export function glossOf(roughness: number, metalness: number): number {
  return Math.max(0, 0.95 - roughness) * (0.5 + 0.5 * metalness);
}
