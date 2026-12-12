import * as T from 'three';

// Keep all the actors of a species in a single draw. Each rigid limb
// rotates around its own model-space pivot, with the same transform
// applied to its normals. gait = stride, attack extension, hit reaction.
const animate = `
  attribute vec4 hinge;
  attribute vec3 gait;
  mat3 poseLimb(){
    float joint=abs(hinge.w);
    float side=sign(hinge.w);
    float swing=side*gait.x;
    float bend=0., spread=0.;
    if(joint==1.) bend=-.56*swing-1.05*gait.y+.22*gait.z; // arm
    if(joint==2.) bend=.66*swing; // leg
    if(joint==3.) bend=.09*swing+.18*gait.y-.21*gait.z; // head
    if(joint==4.) spread=side*(.42*gait.x+.48*gait.y); // wing
    if(joint==5.) spread=.28*swing+side*.39*gait.y; // frond
    float c=cos(bend), s=sin(bend), a=cos(spread), b=sin(spread);
    return mat3(a,b,0., -b*c,a*c,s, b*s,-a*s,c);
  }
`;

export function regalia(material: T.MeshLambertMaterial, atlas: T.Texture, articulated = false) {
  material.customProgramCacheKey = () => (articulated ? 'creature' : 'company');
  material.onBeforeCompile = (shader) => {
    shader.uniforms.regalia = { value: atlas };
    shader.vertexShader =
      'varying vec3 vDye; attribute vec3 pigment; varying vec3 swatch;\n' +
      (articulated ? animate : '') +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `
         #include <color_vertex>
         swatch=pigment;
         vDye=vec3(1.);
         #ifdef USE_INSTANCING_COLOR
           vDye=instanceColor;
         #endif
       `,
      );
    if (articulated)
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
        #include <beginnormal_vertex>
        mat3 pose=poseLimb();
        objectNormal=pose*objectNormal;
      `,
        )
        .replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        transformed=hinge.xyz+pose*(transformed-hinge.xyz);
      `,
        );
    shader.fragmentShader =
      'varying vec3 vDye; uniform sampler2D regalia; varying vec3 swatch;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        vec4 sampleColor=texture2D(regalia,swatch.xy);
        vec3 pigmentColor=sampleColor.rgb;
        vec3 tint=vColor.rgb;
        // Instance tint (frost, recoil, guard) must survive the paint.
        pigmentColor*=vDye;
        diffuseColor.rgb*=mix(tint,pigmentColor,swatch.z * sampleColor.a);
      `,
      );
  };
  return material;
}
