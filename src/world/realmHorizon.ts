import * as T from 'three';
import type { Vec3 } from '../core/math';
import { dragonspineFloor } from './dragonspineTerrain';

// Match the 16 x 16 bedrock grid in all cells that can overlap the
// streamer. Transition only beyond the last complete collision tile.
const half=62,side=half*2, near=40;
const offset=(i:number)=>Math.sign(i)*(Math.min(near,Math.abs(i))*13.75+Math.max(0,Math.abs(i)-near)*55);

/** Coarse terrain outside the collision ring and a translucent deck of valley cloud. */
export class RealmHorizon {
  readonly group = new T.Group();
  private readonly mountains: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  private readonly cloud: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  private cx = NaN;
  private cz = NaN;
  private readonly origin = new T.Vector3();
  constructor(private readonly seed: number) {
    const count = (side + 1) ** 2;
    const g = new T.BufferGeometry();
    g.setAttribute(
      'position',
      new T.BufferAttribute(new Float32Array(count * 3), 3),
    );
    const indices: number[] = [];
    for (let z = 0; z < side; z++)
      for (let x = 0; x < side; x++) {
        // The inner collision tiles already draw the high-resolution mountains.
        if (x >= half-8 && x < half+8 && z >= half-8 && z < half+8) continue;
        const a = z * (side + 1) + x,
          b = a + side + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    g.setIndex(indices);
    this.mountains = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        color: 0x63766c,
        roughness: 0.99,
        flatShading: false,
      }),
    );
    const clouds = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: {
        worldOffset: { value: new T.Vector2() },
        phase: { value: (seed % 1024) * 0.01 },
      },
      vertexShader: `varying vec2 p; uniform vec2 worldOffset;
        void main(){p=position.xy+worldOffset;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p; uniform float phase;
        float h(vec2 a){return fract(sin(dot(a,vec2(127.1,311.7)))*43758.5453);}
        float noise(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
        void main(){vec2 q=p*.006+phase;float n=.57*noise(q)+.3*noise(q*2.7)+.13*noise(q*6.);
        gl_FragColor=vec4(mix(vec3(.61,.68,.65),vec3(.96,.88,.69),n),smoothstep(.29,.74,n)*.42);}`,
    });
    this.cloud = new T.Mesh(new T.PlaneGeometry(4200, 4200), clouds);
    this.cloud.rotation.x = -Math.PI / 2;
    this.group.add(this.mountains, this.cloud);
  }
  cover(p: Vec3): void {
    const cx = Math.floor(p.x / 220),
      cz = Math.floor(p.z / 220);
    if (cx === this.cx && cz === this.cz) return;
    this.cx = cx;
    this.cz = cz;
    const x = (cx + 0.5) * 220,
      z = (cz + 0.5) * 220;
    const positions = this.mountains.geometry.getAttribute('position');
    for (let j = 0; j <= side; j++)
      for (let i = 0; i <= side; i++) {
        const dx = offset(i-half), dz = offset(j-half);
        positions.setXYZ(
          j * (side+1) + i,
          dx,
          dragonspineFloor(x + dx, z + dz, this.seed) - .45,
          dz,
        );
      }
    positions.needsUpdate = true;
    this.mountains.geometry.computeVertexNormals();
    this.mountains.geometry.computeBoundingSphere();
    this.mountains.position.set(x, 0, z);
    this.cloud.position.set(x, 430, z);
    this.cloud.material.uniforms.worldOffset!.value.set(x, -z);
  }
  shiftOrigin(p: Vec3): void {
    this.origin.set(p.x, p.y, p.z);
    this.group.position.copy(this.origin).multiplyScalar(-1);
  }
  dispose(): void {
    this.mountains.geometry.dispose();
    this.mountains.material.dispose();
    this.cloud.geometry.dispose();
    this.cloud.material.dispose();
    this.group.clear();
  }
}
