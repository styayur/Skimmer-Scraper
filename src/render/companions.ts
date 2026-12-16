import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createProceduralAircraft } from './proceduralAircraft';
import type { AgentState } from '../companions/AgentController';
import type { Vec3 } from '../core/math';

/** Three lightweight aircraft share one geometry/material and one instanced draw. */
export class CompanionRenderer {
  private readonly geometry: THREE.BufferGeometry;
  private readonly material = new THREE.MeshStandardMaterial({ vertexColors:true, color: 0xffffff, metalness: 0.55, roughness: 0.35, emissive: 0x173534 });
  public readonly mesh: THREE.InstancedMesh;
  private readonly transform = new THREE.Object3D();
  public constructor() {
    const aircraft = createProceduralAircraft('kite-s');
    const parts:THREE.BufferGeometry[]=[];
    aircraft.group.traverse(node=>{
      if(!(node instanceof THREE.Mesh))return;
      const g=node.geometry as THREE.BufferGeometry;
      const tone=node.material.name==='Ceramic'?new THREE.Color(0xffffff):node.material.color;
      const rgb=new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
      for(let i=0;i<rgb.count;i++)rgb.setXYZ(i,tone.r,tone.g,tone.b);
      g.setAttribute('color',rgb);
      parts.push(g);
    });
    this.geometry=mergeGeometries(parts);
    aircraft.dispose();
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, 3);
    this.mesh.name = 'local-autonomous-companions'; this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    [0x53e5cf, 0xffc67d, 0xff76aa].forEach((color, index) => this.mesh.setColorAt(index, new THREE.Color(color)));
  }
  public update(agents: readonly AgentState[], origin: Vec3, camera: Vec3): void {
    this.mesh.count = Math.min(3, agents.length);
    for (let index = 0; index < this.mesh.count; index++) {
      const agent = agents[index]!;
      const state = agent.flight;
      this.transform.position.set(state.position.x - origin.x, state.position.y - origin.y, state.position.z - origin.z);
      this.transform.rotation.set(state.attitude.pitch, state.attitude.yaw, state.attitude.roll, 'YXZ');
      // Keep a passing wingmate out of the pilot's near plane.
      const distance = this.transform.position.distanceTo(camera);
      this.transform.scale.setScalar(agent.deployed ? .68 * THREE.MathUtils.smoothstep(distance, 6, 17) : 0); this.transform.updateMatrix();
      this.mesh.setMatrixAt(index, this.transform.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  public dispose(): void { this.mesh.removeFromParent(); this.geometry.dispose(); this.material.dispose(); this.mesh.dispose(); }
}
