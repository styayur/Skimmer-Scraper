import * as THREE from 'three';
import { clamp, damp } from '../core/math';

export interface SpeedRibbons {
  object: THREE.Mesh;
  update(
    speed: number,
    boosting: boolean,
    dt: number,
    proximity?: number,
    visualScale?: number,
    yaw?: number,
  ): void;
  hide(): void;
  dispose(): void;
}

// Perspective wind. Each tapered wisp accelerates out of the frame and
// fades before recycling. Keep the forward sightline completely clear.
export const createSpeedRibbons = (): SpeedRibbons => {
  const geometry = new THREE.BufferGeometry();
  const positions = [],
    lanes = [],
    index = [];
  for (let i = 0; i < 96; i++) {
    const angle = i * 2.39996;
    const rate = 0.62 + (i % 13) * 0.053;
    for (const x of [0, 1])
      for (const y of [-1, 1]) {
        positions.push(x, y, 0);
        lanes.push(angle, rate, (i * 0.38193) % 1, 0.35 + (i % 9) * 0.091);
      }
    const j = i * 4;
    index.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('lane', new THREE.Float32BufferAttribute(lanes, 4));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    uniforms: {
      time: { value: 0 },
      power: { value: 0 },
      near: { value: 0 },
      turn: { value: 0 },
      tint: { value: 0 },
    },
    vertexShader: `
      attribute vec4 lane;
      uniform float time, power, near, turn;
      varying float alpha;
      varying float lower;
      void main(){
        float t=fract(time*lane.y+lane.z);
        vec2 dir=vec2(cos(lane.x),sin(lane.x));
        float radius=.48+1.14*t*t;
        float tail=position.x;
        float len=(.07+power*.21)*lane.w*t;
        vec2 p=dir*(radius-tail*len);
        p.x+=turn*(1.25-radius)*.17;
        p+=vec2(-dir.y,dir.x)*position.y*(1.-.94*tail)*(.0006+.002*t*power)*lane.w;
        gl_Position=vec4(p,0.,1.);
        lower=clamp(-p.y,0.,1.);
        alpha=(1.-tail)*smoothstep(.02,.64,t)*(1.-smoothstep(.82,1.,t))*lane.w*(power+.64*lower*near);
      }`,
    fragmentShader: `
      uniform float near, tint;
      varying float alpha, lower;
      void main(){
        vec3 color=mix(vec3(.46,.92,1.),vec3(1.,.46,.27),max(near*lower,tint));
        gl_FragColor=vec4(color,alpha*.88);
        #include <colorspace_fragment>
      }`,
  });
  const object = new THREE.Mesh(geometry, material);
  object.name = 'speed-ribbons';
  object.frustumCulled = false;
  object.renderOrder = 20;
  let last = 0;
  const u = material.uniforms;
  return {
    object,
    update(speed, boost, dt, near = 0, scale = 1, yaw = 0) {
      const fast = clamp((speed - 66) / 36, 0, 1);
      const change = last ? clamp((speed - last) / Math.max(0.04, dt) / 38, -1, 1) : 0;
      last = speed;
      const amount = clamp(fast * 0.53 + (boost ? 0.39 : 0) + Math.abs(change) * 0.66 + near * 0.22, 0, 1.4);
      u.power!.value = damp(u.power!.value, amount * scale, boost ? 11 : 5, dt);
      u.tint!.value = damp(u.tint!.value, Math.max(-change, 0), 6, dt);
      u.turn!.value = damp(u.turn!.value, yaw, 5, dt);
      u.near!.value = near * scale;
      u.time!.value += dt * (0.38 + speed * 0.009 + fast * 0.82) * scale;
      object.visible = u.power!.value > 0.01 || near > 0.05;
    },
    hide() {
      object.visible = false;
      u.power!.value = last = 0;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
};
