import { landscape, terrainGrid, type Stratum } from './landscape';
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { generateTile, isStreamTheme, size, type Theme } from '#v2w-stream';
import { surfaceDetail } from './surfaceDetail';
import { packGeometry, unpackGeometry } from './packedGeometry';
import { CHUNK_SIZE, type WorldSettings } from './worldConfig';
import type { GeneratedChunk } from './worldTypes';

/** Single geometric authority. The worker may permute the BVH index but never the render vertices. */
export class MorphChunkGenerator {
  private readonly bed:Stratum[];
  private readonly theme: Theme;
  private readonly material = new MeshStandardMaterial({
    flatShading: true, vertexColors: true, side: DoubleSide, roughness: .82, metalness: .04,
  });

  constructor(private readonly settings: WorldSettings) {
    if (size !== CHUNK_SIZE || !isStreamTheme(settings.theme)) throw Error('Invalid stream recipe');
    this.theme = settings.theme;
    this.bed=this.theme==='luminous-subterra'?[]:landscape(settings);
    surfaceDetail(this.material, this.theme);
  }

  prepare(chunkX: number, chunkZ: number, revision: number) {
    const tile = generateTile(this.theme, this.settings.seed, chunkX, chunkZ);
    if(this.bed.length){
      const floor=terrainGrid(this.bed,chunkX,chunkZ,8);
      const append=(src:Float32Array,values:number[])=>{
        const out=new Float32Array(src.length+values.length);
        out.set(src); out.set(values,src.length);
        return out;
      };
      tile.positions=append(tile.positions,floor.positions);
      tile.colors=append(tile.colors,floor.colors);
      tile.spans.push({first:(tile.positions.length-floor.positions.length)/3,end:tile.positions.length/3,
        id:this.theme+'.'+this.settings.seed+'.basin'});
    }
    const position = new BufferAttribute(tile.positions, 3);
    const collision = new BufferGeometry().setAttribute('position', position);
    const render = new BufferGeometry().setAttribute('position', position)
      .setAttribute('color', new BufferAttribute(tile.colors, 3));
    const { bridges, islands, buildings, fingerprint, layout, hints, spans } = tile;
    const triangles = position.count / 3;
    return {
      morph: true as const, key: 'chunk:' + chunkX + ':' + chunkZ + ':r' + revision,
      chunkX, chunkZ, revision, origin: { x: chunkX * size, y: 0, z: chunkZ * size },
      render: packGeometry(render), collision: packGeometry(collision), topology: { layout, hints },
      fingerprint, surfaceSpans: spans,
      stats: { bridges, islands, buildings, renderTriangles: triangles, collisionTriangles: triangles },
    };
  }

  assemble(packet: MorphPacket): GeneratedChunk {
    const { render, collision, morph, ...metadata } = packet;
    const group = new Group();
    const mesh = new Mesh(unpackGeometry(render), this.material);
    mesh.name = this.theme;
    mesh.castShadow = true;
    mesh.receiveShadow = mesh.castShadow;
    group.add(mesh);
    group.position.copy(metadata.origin);
    const collisionGeometry = unpackGeometry(collision);
    collisionGeometry.computeBoundingBox();
    return { ...metadata, group, collisionGeometry, bounds: collisionGeometry.boundingBox! };
  }

  generate(x: number, z: number, revision: number) {
    return this.assemble(this.prepare(x, z, revision));
  }
  dispose() { this.material.dispose(); }
}
export type MorphPacket = ReturnType<MorphChunkGenerator['prepare']>;
