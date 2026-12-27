import { landscape, terrainGrid, type Stratum } from './landscape';
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { integrated, isTidal, finish, tileSignature, generateTile, isStreamTheme, size, type Theme } from './integration';
import { tidalWater } from '../render/tidalWeather';
import { surfaceDetail } from './surfaceDetail';
import { packGeometry, unpackGeometry } from './packedGeometry';
import { CHUNK_SIZE, type WorldSettings } from './worldConfig';
import type { GeneratedChunk } from './worldTypes';

/** Single geometric authority. The worker may permute the BVH index but never the render vertices. */
export class MorphChunkGenerator {
  private readonly bed:Stratum[];
  private readonly water: ReturnType<typeof tidalWater> | null;
  private readonly theme: Theme;
  private readonly material = new MeshStandardMaterial({
    flatShading: true, vertexColors: true, side: DoubleSide, roughness: .82, metalness: .04,
  });

  constructor(private readonly settings: WorldSettings) {
    if (size !== CHUNK_SIZE || !isStreamTheme(settings.theme)) throw Error('Invalid stream recipe');
    this.theme = settings.theme;
    this.bed=this.theme==='luminous-subterra'?[]:landscape(settings);
    this.water = isTidal(this.theme) ? tidalWater() : null;
    surfaceDetail(this.material, this.water ? 'tidal' : finish(this.theme));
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
    if (integrated(this.theme)) tile.fingerprint = tileSignature(this.settings.seed, chunkX, chunkZ, tile.positions);
    const liquid = this.water && 'liquid' in tile && tile.liquid instanceof Float32Array ? tile.liquid : null;
    const liquidFingerprint = liquid?.length ? tileSignature(this.settings.seed, chunkX, chunkZ, liquid) : null;
    const position = new BufferAttribute(tile.positions, 3);
    const collision = new BufferGeometry().setAttribute('position', position);
    const render = new BufferGeometry().setAttribute('position', position)
      .setAttribute('color', new BufferAttribute(tile.colors, 3));
    const { bridges, islands, buildings, fingerprint, layout, hints, spans } = tile;
    const triangles = position.count / 3;
    return {
      theme: this.theme, seed: this.settings.seed, morph: true as const, key: 'chunk:' + chunkX + ':' + chunkZ + ':r' + revision,
      chunkX, chunkZ, revision, origin: { x: chunkX * size, y: 0, z: chunkZ * size },
      render: packGeometry(render), collision: packGeometry(collision), topology: { layout, hints: hints.map(h =>
        ({ ...h, kind: h.kind === 'path' ? 'route' as const : h.kind })) },
      fingerprint, liquid, liquidFingerprint, surfaceSpans: spans,
      stats: { bridges, islands, buildings, renderTriangles: triangles, collisionTriangles: triangles },
    };
  }

  assemble(packet: MorphPacket): GeneratedChunk {
    const { render, collision, morph, liquid, liquidFingerprint, ...metadata } = packet;
    if ((this.water ? !(liquid instanceof Float32Array) : liquid !== null) ||
        (liquid?.length ? (liquid.length % 9 || liquid.length > 9 * 32768 ||
          liquid.some((v,i) => !Number.isFinite(v) || (i%3===1 ? Math.abs(v)>10000 : v<-.001 || v>size+.001)) ||
          tileSignature(packet.seed, packet.chunkX, packet.chunkZ, liquid) !== liquidFingerprint)
          : liquidFingerprint !== null)) throw Error('Invalid tidal water');
    if (integrated(this.theme)) {
      const positions = (data: typeof render) => {
        const attrs = data.attributes.filter(item => item.name === 'position');
        return !data.index && attrs.length === 1 && attrs[0].itemSize === 3 &&
          !attrs[0].normalized ? attrs[0].array : undefined;
      };
      const a = positions(render), b = positions(collision);
      const { chunkX, chunkZ, revision, origin } = packet;
      if (packet.theme !== this.theme || packet.seed !== this.settings.seed ||
          packet.key !== 'chunk:' + chunkX + ':' + chunkZ + ':r' + revision ||
          origin.x !== chunkX * size || origin.y !== 0 || origin.z !== chunkZ * size ||
          !(a instanceof Float32Array) || !(b instanceof Float32Array) ||
          a.length !== b.length || a.length % 9 || !a.length ||
          packet.stats.renderTriangles !== a.length / 9 || packet.stats.collisionTriangles !== a.length / 9 ||
          tileSignature(packet.seed, packet.chunkX, packet.chunkZ, a) !== packet.fingerprint ||
          (a !== b && a.some((v, i) => v !== b[i]))) throw Error('Invalid stream binding');
    }
    const group = new Group();
    const mesh = new Mesh(unpackGeometry(render), this.material);
    mesh.name = this.theme;
    mesh.castShadow = true;
    mesh.receiveShadow = mesh.castShadow;
    group.add(mesh);
    if (liquid?.length && this.water) {
      const water = new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(liquid, 3)), this.water);
      water.name = 'tidal-water';
      group.add(water);
      metadata.stats = { ...metadata.stats, renderTriangles: metadata.stats.renderTriangles + liquid.length / 9 };
    }
    group.position.copy(metadata.origin);
    const collisionGeometry = unpackGeometry(collision);
    collisionGeometry.computeBoundingBox();
    return { ...metadata, group, collisionGeometry, bounds: collisionGeometry.boundingBox! };
  }

  generate(x: number, z: number, revision: number) {
    return this.assemble(this.prepare(x, z, revision));
  }
  dispose() { this.material.dispose(); this.water?.dispose(); }
}
export type MorphPacket = ReturnType<MorphChunkGenerator['prepare']>;
