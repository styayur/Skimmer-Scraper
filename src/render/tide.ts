import * as THREE from 'three';
import type { Vec3 } from '../core/math';
import type { FlightState } from '../flight/flightModel';
import { skyColors, type Interworld } from '../game/interworld';

const vertexShader = `
varying vec2 v;
void main(){
  v=position.xy;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

const aperture = `
varying vec2 v;
uniform float time, open, opacity, note;
uniform vec3 ink;
const float tau=6.2831853;
float glow(float x,float k){return exp(-abs(x)*k);}
void main(){
  float r=length(v), a=atan(v.y,v.x), t=time*.63;
  float rim=r-1.;
  float wave=sin(3.*a-t*3.+sin(7.*a+t))*0.036;
  float twin=sin(a*2.+t*3.)*.11;
  float teeth=smoothstep(.32,.95,cos(36.*a+t*2.));
  float bells=pow(max(0.,cos(3.*a+1.57)),24.);
  float crown=pow(max(0.,cos(a*6.-t)),16.);
  float flux=glow(rim+wave,80.) + glow(rim-.145-twin,115.)*.72;
  float core=glow(rim,135.)+glow(rim+.055,150.)*.6;
  float marks=teeth*glow(rim-.086,44.)*.83+crown*glow(rim-.2,13.);
  float well=pow(max(0.,1.-abs(rim)),3.);
  float spiral=.5+.5*cos(6.*a+17.*r-t*6.+sin(4.*a+t)*1.7);
  float silk=well*spiral*spiral*.65;
  float alpha;
  vec3 col;
  if(note>.5){
    // A broken gold bow with a diamond on the lower edge.
    vec2 q=vec2(v.x,v.y+.91);
    float diamond=abs(q.x)+abs(q.y)*.56;
    float arc=smoothstep(-.64,.18,-v.y);
    float fire=glow(rim,56.)*arc+glow(rim-.1,98.)*arc*.5;
    alpha=min(1.,fire*1.6+glow(rim,8.)*.44*arc+glow(diamond-.13,33.)+bells*glow(rim,13.)*.4);
    col=mix(ink,vec3(2.,1.9,1.1),fire+glow(diamond-.13,48.));
  }else{
    float halo=glow(rim,7.)*.47;
    float spokes=bells*glow(rim,5.)+.32*marks;
    alpha=min(1.,core+flux+marks+spokes+halo+open*(silk+.34*well));
    col=mix(ink,vec3(1.8,1.9,2.),min(1.,core+flux*.52+spokes*.8));
    col*=.68+open*.36+halo;
    if(r<.985 && open>.5){
      float depth=1.-r;
      float swirl=a+sin(3.*a+t)*.085+depth*2.4-t*.9;
      float rays=pow(.5+.5*cos(swirl*27.),5.);
      float ripples=pow(.5+.5*cos(swirl*4.+r*18.),3.);
      float iris=smoothstep(.14,.94,r);
      vec3 liquid=mix(vec3(.012,.013,.082),ink,(.12+.33*ripples+.48*rays)*iris);
      col=mix(liquid,col,smoothstep(.82,.99,r));
      alpha=max(alpha,.41+iris*.38);
    }
  }
  gl_FragColor=vec4(col,alpha*opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// One deforming wing and tail surface shared by the shoal. Distinct phases
// travel down the leading edge and into the long trailing filaments.
const rayVertex = `
varying vec2 v;
uniform float time;
void main() {
  v=uv;
  float s=2.*uv.x-1., u=abs(s), h=uv.y;
  float chord=pow(max(0.,1.-u),1.24);
  float tip=sin(u*3.14);
  float beat=time*1.96-u*2.5-h*.62;
  vec3 p=vec3(s,(.32*sin(beat)+.12)*u*u+.065*tip-.055*h,
    -.30+.58*u+chord*.69*h-.20*tip);
  float tail=pow(1.-u,94.);
  p.z+=tail*h*h*1.7;
  p.y+=tail*h*h*.13*sin(time*2.1-h*5.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const rayFragment = `
varying vec2 v;
uniform vec3 ink;
uniform float opacity;
void main(){
  float u=abs(v.x*2.-1.);
  float veins=pow(abs(sin(44.*u+3.*v.y)),16.);
  float edge=pow(1.-v.y,14.)+pow(v.y,20.);
  float spots=smoothstep(.87,1.,cos(u*57.))*smoothstep(.72,.98,cos(21.*v.y+u*17.));
  float light=edge+veins*.26+spots+.8*pow(1.-u,36.);
  gl_FragColor=vec4(mix(ink*.28,vec3(1.1,1.3,1.3),light),opacity*min(1.,.68+light));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function shader(vertex: string, fragment: string) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    uniforms: {
      time: { value: 0 },
      ink: { value: new THREE.Color() },
      opacity: { value: 1 },
      open: { value: 0 },
      note: { value: 0 },
    },
  });
}
const back = new THREE.Vector3(0, 0, 1);

export class Tide {
  readonly group = new THREE.Group();
  private readonly plane = new THREE.PlaneGeometry(3.2, 3.2);
  private readonly fin = new THREE.PlaneGeometry(1, 1, 96, 10);
  private readonly rings = Array.from(
    { length: 4 },
    () => new THREE.Mesh(this.plane, shader(vertexShader, aperture)),
  );
  private readonly rays = Array.from(
    { length: 7 },
    () => new THREE.Mesh(this.fin, shader(rayVertex, rayFragment)),
  );
  private readonly axis = new THREE.Vector3();

  constructor() {
    this.group.visible = false;
    this.group.add(...this.rings, ...this.rays);
    for (const obj of this.rays) obj.frustumCulled = false;
  }

  update(trip: Interworld, state: FlightState, origin: Vec3, scale: number) {
    const g = trip.gate;
    this.group.visible = !!trip.sky;
    const time = state.elapsed;
    for (const [i, mesh] of this.rings.entries()) {
      const disk = i ? g?.notes[i - 1] : g?.mouth;
      mesh.visible = false;
      if (!g || !disk || (i && i <= g.passed)) continue;
      mesh.visible = true;
      mesh.position.copy(disk.center).sub(origin);
      mesh.quaternion.setFromUnitVectors(back, this.axis.copy(g.normal).negate());
      mesh.scale.setScalar(disk.radius);
      const m = mesh.material.uniforms;
      m.ink!.value.setHex(i ? 0xffa42b : g.struck === 3 ? 0xffca4d : skyColors[g.destination]);
      m.note!.value = i;
      m.open!.value = Number(g.armed);
      m.time!.value = time * scale;
      const dist = mesh.position.distanceTo(state.position);
      m.opacity!.value = Math.min(1, g.age * 3, dist / 10) * (i ? 0.93 : g.armed ? 0.97 : 0.68);
      if (!i) m.opacity!.value *= 0.86 + 0.14 * scale;
    }

    // Large migrating silhouettes break up the regular parallel warp in
    // Silk. A chord brings a near, fast-moving flock into every world.
    const silk = trip.sky === 'silk-expanse',
      sky = trip.sky === 'celestial-archipelago';
    const reward = trip.resonance > 0;
    for (const [i, mesh] of this.rays.entries()) {
      mesh.visible = reward || ((silk || sky) && i < (silk ? 7 : 3));
      if (!mesh.visible) continue;
      const phase = time * scale + i * 3.65;
      const m = mesh.material.uniforms;
      m.time!.value = phase;
      m.ink!.value.setHex(reward ? 0xffb044 : sky ? 0x3789aa : i % 2 ? 0xff82af : 0x74cfff);
      const side = i % 2 ? 1 : -1;
      if (reward) {
        const since = 12 - trip.resonance,
          arc = Math.sin(since * 0.46);
        const x = side * (11 + i * 3 + arc * 15),
          z = since * 9 + 7 + i * 7;
        const yaw = state.attitude.yaw;
        mesh.position.set(
          state.position.x + Math.cos(yaw) * x - Math.sin(yaw) * z,
          state.position.y + 2.5 + i * 1.65 + arc * 6 + Math.cos(phase) * 1.3,
          state.position.z - Math.sin(yaw) * x - Math.cos(yaw) * z,
        );
        mesh.rotation.set(0.24, yaw + side * 0.5 * Math.cos(since * 0.46), side * 0.57, 'YXZ');
        mesh.scale.setScalar(4.8 + i * 1.3);
        m.opacity!.value = Math.min(1, since * 3, trip.resonance * 0.7) * (0.45 + 0.53 * scale);
      } else {
        const z = state.position.z + origin.z - 72;
        const lane = Math.floor((z + 125 + i * 31) / 680);
        const dz = lane * 680 - 114 - i * 31 - z;
        const size = i === 0 ? 57 : 11 + i * 2;
        const x = side * (103 + i * 19) + Math.sin(time * 0.34 * scale + lane * 7) * 81;
        const px = state.position.x + origin.x;
        const island = Math.round((px - 110) / 1100);
        const edge = 1 - THREE.MathUtils.smoothstep(Math.abs(px - 110 - island * 1100), 410, 545);
        mesh.position.set(
          110 + 1100 * island + x - origin.x,
          153 + Math.sin(phase * 0.35) * 11 + i * 6 + (sky ? 24 : 0),
          state.position.z + dz,
        );
        mesh.scale.setScalar(size);
        mesh.rotation.set(0.24, side * 1.15 + Math.cos(phase * 0.14) * 0.47, 0.59 * Math.cos(phase * 0.33), 'YXZ');
        m.opacity!.value =
          edge * 0.85 * THREE.MathUtils.smoothstep(dz, -616, -367) * (1 - THREE.MathUtils.smoothstep(dz, -28, 10));
      }
    }
  }

  dispose() {
    this.plane.dispose();
    this.fin.dispose();
    for (const mesh of [...this.rings, ...this.rays]) mesh.material.dispose();
  }
}
