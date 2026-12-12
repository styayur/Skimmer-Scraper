import { MeshBasicMaterial } from 'three';
import { SplatAccumulator, SplatMesh } from '@sparkjsdev/spark';

export { SparkRenderer, SplatFileType } from '@sparkjsdev/spark';

// A disabled quad has no draw and allocates no renderer resources.
const inactiveQuadMaterial = new MeshBasicMaterial({ visible: false });

export class DistrictSplatMesh extends SplatMesh {
  override dispose() {
    // Spark 2.4.0 caches one compute program for this immutable page's generator.
    // Three retains every rendered shader material until it receives dispose().
    const generator = this.generator ?? this.covGenerator;
    const program = generator && SplatAccumulator.generatorProgram.get(generator);
    if (generator && program) {
      const material = program.prepareMaterial();
      SplatAccumulator.generatorProgram.delete(generator);
      if (SplatAccumulator.fullScreenQuad.material === material) {
        SplatAccumulator.fullScreenQuad.material = inactiveQuadMaterial;
      }
      material.dispose();
    }
    super.dispose();
  }
}
