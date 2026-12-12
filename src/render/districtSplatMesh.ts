import { Mesh, MeshBasicMaterial, type Scene, type WebGLRenderer } from 'three';
import { SplatAccumulator, SplatMesh, type SplatMeshOptions } from '@sparkjsdev/spark';

export { SparkRenderer, SplatFileType } from '@sparkjsdev/spark';

// A disabled quad has no draw and allocates no renderer resources.
const inactiveQuadMaterial = new MeshBasicMaterial({ visible: false });

export class DistrictSplatMesh extends SplatMesh {
  constructor(options: SplatMeshOptions, private readonly hostRenderer: WebGLRenderer) {
    super(options);
  }

  override dispose() {
    // Spark 2.4.0 caches one compute program for this immutable page's generator.
    // Three retains every rendered shader material until it receives dispose().
    const generator = this.generator ?? this.covGenerator;
    const program = generator && SplatAccumulator.generatorProgram.get(generator);
    if (generator && program) {
      const material = program.prepareMaterial();
      SplatAccumulator.generatorProgram.delete(generator);
      const quad = SplatAccumulator.fullScreenQuad;
      // Three r187 indexes this pass by the Mesh that FullScreenQuad.render()
      // supplies as its scene. At both the top-level and nested pass, its last
      // opaque draw still references the old material until the next quad draw.
      const quadMesh = Reflect.get(quad, '_mesh');
      if (quadMesh instanceof Mesh && quadMesh.material === quad.material) {
        for (const depth of [0, 1]) {
          const list = this.hostRenderer.renderLists.get(quadMesh as unknown as Scene, depth);
          for (const item of list.opaque) {
            if (item.object === quadMesh && item.material === material) {
              item.material = inactiveQuadMaterial;
            }
          }
        }
      }
      if (quad.material === material) {
        quad.material = inactiveQuadMaterial;
      }
      material.dispose();
    }
    super.dispose();
  }
}
