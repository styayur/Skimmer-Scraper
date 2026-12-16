import * as THREE from 'three';
import type { FlightState } from '../flight/flightModel';
import { clamp, damp, type Vec3 } from '../core/math';

const segments = 32;
const bands = 3;
const points = segments * bands * 2;

// Inertial wingtip condensation and a shorter, hotter exhaust core. Each
// sample remembers its own attitude, so turns leave a curved wake behind.
export class JetWake {
  private readonly vertices = new THREE.BufferAttribute(new Float32Array(points * 3), 3).setUsage(
    THREE.DynamicDrawUsage,
  );
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 v;
      varying float band;
      attribute float center;
      void main(){
        v=uv; band=center;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      varying float band;
      uniform vec3 hue;
      uniform float strength, heat, time;
      void main(){
        float d=abs(v.x);
        float fade=(1.-v.y)*(1.-v.y);
        float ripples=.83+.17*sin(v.y*43.-time*26.+6.*d);
        float jet=1.-smoothstep(.42,1.,d);
        float beam=(exp(-d*8.)+.46*exp(-d*3.6))*jet;
        beam+=.2*pow(max(0.,cos(d*17.+v.y*16.)),8.)*jet;
        beam*=mix(1.,.85+.15*sin(71.*v.y-time*19.),band);
        float intensity=mix(strength,heat,band)*fade*ripples;
        vec3 col=mix(hue,vec3(.82,1.,1.),pow(1.-d,9.)*.86);
        gl_FragColor=vec4(col*1.18,min(1.,beam*intensity*1.42));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    uniforms: {
      strength: { value: 0 },
      heat: { value: 0 },
      time: { value: 0 },
      hue: { value: new THREE.Color() },
    },
    depthWrite: false,
    transparent: true,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    blending: THREE.AdditiveBlending,
  });
  readonly mesh = new THREE.Mesh(this.geometry, this.material);
  private readonly path = Array.from({ length: segments }, () => ({
    p: new THREE.Vector3(),
    x: new THREE.Vector3(),
    z: new THREE.Vector3(),
    time: 0,
  }));
  private readonly rotation = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly offset = new THREE.Vector3();
  private readonly blue = new THREE.Color(0x39eaff);
  private readonly rose = new THREE.Color(0xff285a);
  private readonly gold = new THREE.Color(0xffad31);
  private power = 0;
  private lastSpeed = 0;
  private size = 0;
  private kick = 0;
  private cue = 0;
  private release = false;

  constructor() {
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    const uv = [],
      center = [],
      index = [];
    for (let i = 0; i < points; i += 2) {
      const j = (i / 2) % segments;
      uv.push(-1, j / (segments - 1), 1, j / (segments - 1));
      center.push(+(i >= 4 * segments), +(i >= 4 * segments));
      if (j > 0) index.push(i - 2, i - 1, i, i, i - 1, i + 1);
    }
    this.geometry.setAttribute('position', this.vertices);
    this.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.geometry.setAttribute('center', new THREE.Float32BufferAttribute(center, 1));
    this.geometry.setIndex(index);
  }

  pulse(release: boolean) {
    this.cue = 1;
    this.release = release;
  }
  clear() {
    this.mesh.visible = false;
    this.size = this.power = this.lastSpeed = this.kick = this.cue = 0;
  }
  rebase(delta: Vec3) {
    for (const s of this.path) s.p.sub(delta);
  }

  update(
    s: FlightState,
    near: number,
    gliding: boolean,
    scale: number,
    reward: boolean,
    visible: boolean,
    span: number,
  ) {
    const previous = this.path[0]!;
    const dt = s.elapsed - previous.time;
    if (dt < 0 || dt > 0.35 || previous.p.distanceTo(s.position) > 42) this.clear();
    if (!this.size || dt > 0) {
      const sample = this.path.pop()!;
      this.path.unshift(sample);
      this.size = Math.min(this.size + 1, segments);
      this.rotation.set(s.attitude.pitch, s.attitude.yaw, s.attitude.roll, 'YXZ');
      sample.time = s.elapsed;
      sample.p.copy(s.position);
      sample.x.set(1, 0, 0).applyEuler(this.rotation);
      sample.z.set(0, 0, 1).applyEuler(this.rotation);
      const elapsed = clamp(dt, 0, 0.1);
      const surge = this.lastSpeed ? clamp((s.speed - this.lastSpeed) / Math.max(0.05, elapsed) / 38, -1, 1) : 0;
      this.kick = damp(this.kick, surge, 9, elapsed);
      this.cue = Math.max(0, this.cue - elapsed * 2.1);
      this.power = damp(this.power, s.boosting ? 1 : 0, s.boosting ? 13 : 4, elapsed);
      this.lastSpeed = s.speed;
    }
    this.mesh.visible = visible && this.size > 1;
    if (!this.mesh.visible) return;
    const fast = clamp((s.speed - 64) / 38, 0, 1);
    const energy = clamp(
      0.62 * this.power +
        0.42 * fast +
        0.38 * Math.abs(this.kick) +
        0.38 * near +
        0.28 * Number(gliding) +
        0.5 * this.cue,
      0,
      1.35,
    );
    const u = this.material.uniforms;
    u.hue!.value.copy(this.blue).lerp(
      this.rose,
      clamp(0.6 * near + 0.33 * Number(gliding) - this.kick * 0.67 + this.cue * (this.release ? 1 : -1), 0, 1),
    );
    if (reward) u.hue!.value.copy(this.gold);
    u.strength!.value = scale * (energy + 0.12 + (reward ? 0.7 : 0));
    u.heat!.value = scale * (0.24 + energy * 0.91);
    u.time!.value = s.elapsed * scale;
    const uv = this.geometry.getAttribute('uv');
    for (let i = 0; i < bands; i++) {
      const side = i === 0 ? -1 : i === 1 ? 1 : 0;
      const length = side ? 0.15 + energy * 0.28 : 0.064 + energy * 0.112;
      for (let j = 0; j < segments; j++) {
        const sample = this.path[Math.min(j, this.size - 1)]!;
        const age = clamp((s.elapsed - sample.time) / length, 0, 1);
        const width = (side ? 0.17 + 0.34 * energy : 0.34 + 0.22 * energy) * (1 - age) * (1 + age * 1.65);
        const start = (i * segments + j) * 2;
        uv.setY(start, age);
        uv.setY(start + 1, age);
        this.offset
          .copy(sample.p)
          .addScaledVector(sample.z, side ? 1.38 : 2.58)
          .addScaledVector(sample.x, side * (span + age * 0.85));
        for (const sign of [-1, 1]) {
          const k = (i * segments + j) * 2 + (sign + 1) / 2;
          const w = sign * width;
          this.vertices.setXYZ(
            k,
            this.offset.x + sample.x.x * w,
            this.offset.y + sample.x.y * w,
            this.offset.z + sample.x.z * w,
          );
        }
      }
    }
    uv.needsUpdate = true;
    this.vertices.needsUpdate = true;
  }

  dispose() {
    this.material.dispose();
    this.geometry.dispose();
  }
}
