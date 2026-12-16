import { hashNumbers, seededRandom } from './deterministic';
import { cityDistrictAt } from './cityDistricts';
import { chance, range, type Random } from './rng';
import { CHUNK_SIZE, DENSE_GENERATOR_VERSION, type WorldSettings } from './worldConfig';

export const inSpawnSafetyCorridor = (worldX: number, worldZ: number): boolean =>
  worldZ > -120 && worldZ < 220 && Math.abs(worldX) < 92;

/** Terrain and skyline consume the exact same lot RNG, boundaries and district heights. */
export function visitCityLots(settings: WorldSettings, chunkX: number, chunkZ: number, revision: number,
  addTower: (x:number,z:number,width:number,depth:number,height:number,lotSize:number,
    rng:Random,signature:number,district?:ReturnType<typeof cityDistrictAt>)=>void,
  garden?: (x:number,z:number)=>void) {
    const denseCity = settings.generatorVersion >= DENSE_GENERATOR_VERSION;
    const spacing = settings.config.streetSpacing;
    const streetWidth = settings.config.streetWidth;
    const lotSize = Math.max(10, (spacing - streetWidth) / 2);
    const x0 = chunkX * CHUNK_SIZE;
    const z0 = chunkZ * CHUNK_SIZE;
    const blockStartX = Math.floor(x0 / spacing) - 1;
    const blockEndX = Math.ceil((x0 + CHUNK_SIZE) / spacing) + 1;
    const blockStartZ = Math.floor(z0 / spacing) - 1;
    const blockEndZ = Math.ceil((z0 + CHUNK_SIZE) / spacing) + 1;

    for (let blockX = blockStartX; blockX <= blockEndX; blockX += 1) {
      for (let blockZ = blockStartZ; blockZ <= blockEndZ; blockZ += 1) {
        for (let subX = 0; subX < 2; subX += 1) {
          for (let subZ = 0; subZ < 2; subZ += 1) {
            const lotRandom = seededRandom(settings.seed, settings.generatorVersion, revision, 'lot', blockX, blockZ, subX, subZ);
            const centerX = blockX * spacing + streetWidth * 0.5 + lotSize * (subX + 0.5);
            const centerZ = blockZ * spacing + streetWidth * 0.5 + lotSize * (subZ + 0.5);
            if (denseCity && (centerX < x0 || centerX >= x0 + CHUNK_SIZE || centerZ < z0 || centerZ >= z0 + CHUNK_SIZE)) continue;
            const district = denseCity ? cityDistrictAt(settings.seed, centerX, centerZ) : undefined;
            const effectiveDensity = district
              ? Math.min(0.79, Math.max(0.38, settings.config.buildingDensity + (district.towers - 0.5) * 0.32))
              : Math.min(0.78, settings.config.buildingDensity * (0.78 + settings.config.farDensity * 0.28));
            if (!chance(lotRandom, effectiveDensity)) {
              if (district && district.gardens > 0.57 && !inSpawnSafetyCorridor(centerX, centerZ)
                && centerX > x0 + 14 && centerX < x0 + CHUNK_SIZE - 14
                && centerZ > z0 + 14 && centerZ < z0 + CHUNK_SIZE - 14) {
                garden?.(centerX-x0,centerZ-z0);
              }
              continue;
            }
            const variation = Math.min(denseCity ? 1.05 : 1.18, settings.config.buildingVariation);
            const maxWidth = lotSize * range(lotRandom, 0.56, denseCity ? 0.76 : 0.82) * variation;
            const maxDepth = lotSize * range(lotRandom, 0.56, denseCity ? 0.76 : 0.82) * variation;
            if (centerX - maxWidth * 0.5 < x0 + 2 || centerX + maxWidth * 0.5 > x0 + CHUNK_SIZE - 2) continue;
            if (centerZ - maxDepth * 0.5 < z0 + 2 || centerZ + maxDepth * 0.5 > z0 + CHUNK_SIZE - 2) continue;
            if (inSpawnSafetyCorridor(centerX, centerZ)) continue;
            const heightVariation = 0.72 + lotRandom() * 0.56 * settings.config.buildingVariation;
            const districtHeight = district ? 0.77 + district.towers * 0.43 : 1;
            const height = range(lotRandom, settings.config.buildingHeightMin, settings.config.buildingHeightMax) * heightVariation * districtHeight;
            addTower(centerX, centerZ, maxWidth, maxDepth, height, lotSize, lotRandom, hashNumbers(blockX, blockZ, subX, subZ), district);
          }
        }
      }
    }
}
