import * as T from 'three';

// Sample flowing noise in the flame's local coordinates so the leading edge
// stays on the damage line regardless of the camera angle or device scale.
export function flameMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float clock;
      varying vec2 vUv;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x),
                   mix(hash(i+vec2(0.,1.)), hash(i+1.), f.x), f.y);
      }
      void main() {
        float y = vUv.y;
        vec2 p = vec2(vUv.x*8., y*3. - clock*2.25);
        // Coarse eddies bend the tongues, finer rising ripples break up the tips.
        p.x += (.16 + y) * (noise(p*.8 + 7.) - .5) * 1.65;
        float billow = noise(p)*.55 + noise(p*2.3)*.29 + noise(p*4.8)*.12 + noise(p*9.)*.04;
        float rim = smoothstep(0., .065, min(vUv.x, 1.-vUv.x));
        float heat = (billow - .5)*1.24 + .74 - y*1.37 - .32*(1.-rim);
        vec3 color = mix(vec3(1.,.045,.008), vec3(1.,.44,.015), smoothstep(-.06,.21,heat));
        color = mix(color, vec3(1.,.88,.14), smoothstep(.18,.48,heat));
        color = mix(color, vec3(1.,1.,.88), smoothstep(.43,.81,heat));
        float alpha = (.32*smoothstep(-.35,.1,heat) + .68*smoothstep(-.055,.08,heat)) * rim;
        gl_FragColor = vec4(color,alpha * (1.-smoothstep(.83,1.,y)));
      }`,
  });
}
