import * as T from 'three';

// Keep the center transparent for the character and lane warnings. The
// highlights follow the curved surface, even when viewed from the far rail.
const shell = new T.SphereGeometry(1, 40, 24);

export class Ward {
  private uniforms = {
    glow: { value: new T.Color() },
    time: { value: 0 },
    opacity: { value: 0 },
    ripple: { value: 1 },
    front: { value: 1 },
  };
  private mesh = new T.Mesh(
    shell,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.uniforms,
      vertexShader: `
      varying vec3 local, eye, surface;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        local=position;
        surface=normalMatrix*normal;
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      uniform vec3 glow;
      uniform float time, opacity, ripple, front;
      varying vec3 local, eye, surface;
      void main(){
        vec3 p=normalize(local);
        float f=clamp(dot(normalize(eye),normalize(surface)),0.,1.);
        float rim=pow(1.-f,2.7);
        float shine=pow(max(0.,dot(p,normalize(vec3(-.58,.81,.12)))),48.);
        float crest=1.-smoothstep(.01,.04,abs(f-.28));
        // Linked, tapered diamonds set into the lower collar.
        float u=atan(p.z,p.x)*2.54648;
        float v=abs(p.y-.03);
        float edge=abs(2.*fract(u)-1.)+v*5.4;
        float wire=(1.-smoothstep(.04,.14,abs(edge-1.)))*.48;
        float gem=1.-smoothstep(.24,.39,edge);
        float glint=.66+.34*cos(u*1.56-time*2.4);
        float wave=abs(distance(p,vec3(0.,.48,front*.877))-ripple*2.2);
        float flash=(1.-smoothstep(.012,.18,wave))*(1.-ripple);
        float border=(wire+gem)*glint+crest*.48;
        vec3 tint=glow*(.82+rim+border)+vec3(.92,.95,1.)*(shine+flash+border*.58+rim*.52);
        float a=.044+.93*rim+border+.47*shine+.82*flash;
        gl_FragColor=vec4(tint,opacity*min(1.,a));
        #include <colorspace_fragment>
      }`,
    }),
  );
  private started = -Infinity;
  private released = -Infinity;
  private impact = -Infinity;
  private active = false;

  constructor(scene: T.Scene, enemy: boolean) {
    this.uniforms.front.value = enemy ? 1 : -1;
    scene.add(this.mesh);
    this.reset();
  }

  reset() {
    this.mesh.visible = this.active = false;
    this.released = this.impact = -Infinity;
  }

  update(
    now: number,
    reduced: boolean,
    x: number,
    y: number,
    z: number,
    radius: number,
    color: number,
    hit: boolean,
  ) {
    if (color && !this.active) this.started = now;
    if (!color && this.active) this.released = now;
    this.active = !!color;
    const fade = this.active ? 0 : (now - this.released) / 0.18;
    this.mesh.visible = fade < 1;
    if (!this.mesh.visible) return;
    if (hit && now - this.impact >= 0.2) this.impact = now;
    const u = this.uniforms;
    if (color) u.glow.value.setHex(color);
    u.time.value = reduced ? 0 : now;
    u.ripple.value = reduced ? 1 : Math.min(1, (now - this.impact) / 0.38);
    const rise = reduced ? 1 : Math.min(1, (now - this.started) / 0.17);
    const scale = radius * (1 - 0.48 * (1 - rise) ** 3 + (reduced ? 0 : 0.09 * fade));
    u.opacity.value = (0.55 + rise * 0.45) * (1 - fade);
    this.mesh.scale.set(scale, scale * 1.19, scale);
    this.mesh.position.set(x, y, z);
  }
}
