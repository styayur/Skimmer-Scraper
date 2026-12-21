import { integrated, isStreamTheme } from './integration';
import { MorphChunkGenerator } from './morphChunk';
import { ForgeChunkGenerator } from './procedural/forgeChunk';
import { KineticChunkGenerator } from './kinetic/kineticChunk';
import { kineticLibrary } from './kinetic/sweep';
import { DragonspineChunkGenerator } from './dragonspineChunk';
import { ChunkGenerator } from './chunkGenerator';
import { MeshBVH } from 'three-mesh-bvh';
import { restoreStreamTree } from './streamCollision';
import type { CityWorkerResult } from './cityChunk.worker';
import type { GeneratedChunk } from './worldTypes';
import type { WorldSettings } from './worldConfig';

export const chunkKey = (chunkX: number, chunkZ: number): string => String(chunkX) + ':' + String(chunkZ);

export interface ChunkSourceRequest {
  chunkX: number;
  chunkZ: number;
  revision: number;
}

export interface ChunkSource {
  generate(request: ChunkSourceRequest): Promise<GeneratedChunk>;
  dispose(): void;
}

export class CityWorkerSource implements ChunkSource {
  private worker: Worker | null = null;
  private workerReady = false;
  private readonly generator: ChunkGenerator | ForgeChunkGenerator | KineticChunkGenerator | MorphChunkGenerator;
  private pending?: {
    request: ChunkSourceRequest;
    timeout: ReturnType<typeof setTimeout>;
    resolve: (result: GeneratedChunk) => void;
    reject: (error: Error) => void;
  };
  private disposed = false;

  constructor(settings: WorldSettings) {
    this.generator = isStreamTheme(settings.theme) ? new MorphChunkGenerator(settings) :
      settings.theme === 'kinetic-city' ? new KineticChunkGenerator(settings) :
      settings.theme === 'worldforge' ? new ForgeChunkGenerator(settings) : new ChunkGenerator(settings);
    try {
      this.worker = new Worker(new URL('./cityChunk.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onerror = () => this.stopWorker(new Error('City geometry worker unavailable'));
      this.worker.onmessageerror = () => this.stopWorker(new Error('Invalid city geometry packet'));
      this.worker.onmessage = ({ data }: MessageEvent<'ready' | CityWorkerResult | { error: string }>) => {
        if (!this.worker) return;
        if (data === 'ready') {
          this.workerReady = true;
          return;
        }
        if (!data || typeof data !== 'object') {
          this.stopWorker(new Error('Invalid city geometry packet'));
          return;
        }
        if ('error' in data) {
          this.stopWorker(new Error(data.error));
          return;
        }
        const pending = this.pending;
        if (!pending) return;
        try {
          const started = performance.now();
          const packet = data.packet;
          const { chunkX, chunkZ, revision } = pending.request;
          if (packet.chunkX !== chunkX || packet.chunkZ !== chunkZ || packet.revision !== revision)
            throw new Error('Stale city geometry packet');
          const chunk = 'morph' in packet && this.generator instanceof MorphChunkGenerator ? this.generator.assemble(packet) :
            'kinetic' in packet && this.generator instanceof KineticChunkGenerator ? this.generator.assemble(packet) :
            'forge' in packet && this.generator instanceof ForgeChunkGenerator ? this.generator.assemble(packet) :
            'surfaces' in packet && this.generator instanceof ChunkGenerator ? this.generator.assemble(packet) : null;
          if (!chunk) throw new Error('Worker returned geometry for a different world');
          chunk.collisionTree = 'morph' in packet && integrated(packet.theme)
            ? restoreStreamTree(data.collisionTree, chunk.collisionGeometry)
            : MeshBVH.deserialize(data.collisionTree, chunk.collisionGeometry);
          chunk.workerBuildMs = data.workerBuildMs;
          chunk.synchronousBuildMs = performance.now() - started;
          clearTimeout(pending.timeout);
          this.pending = undefined;
          pending.resolve(chunk);
        } catch (error) {
          this.stopWorker(error instanceof Error ? error : new Error(String(error)));
        }
      };
      this.worker.postMessage(settings);
    } catch {
      this.stopWorker(new Error('City geometry worker unavailable'));
    }
  }

  private stopWorker(error: Error): void {
    this.worker?.terminate();
    this.worker = null;
    this.workerReady = false;
    if (this.pending) clearTimeout(this.pending.timeout);
    this.pending?.reject(error);
    this.pending = undefined;
  }

  async generate(request: ChunkSourceRequest): Promise<GeneratedChunk> {
    if (this.disposed) throw new Error('City source disposed');
    if (this.pending) throw new Error('City source already generating a chunk');
    // Spawn collision must remain available while the worker bundle is in transit.
    if (this.worker && this.workerReady) {
      try {
        return await new Promise<GeneratedChunk>((resolve, reject) => {
          // A silent worker must not permanently occupy the only generation slot.
          const timeout = setTimeout(() => this.stopWorker(new Error('City worker timed out')), 5_000);
          this.pending = { request: { ...request }, timeout, resolve, reject };
          this.worker!.postMessage(request);
        });
      } catch (error) {
        if (this.disposed) throw error;
        this.stopWorker(new Error('Switching to inline city generation'));
      }
    }
    await yieldToBrowser();
    if (this.disposed) throw new Error('City source disposed');
    const started = performance.now();
    const chunk = await this.generator.generate(request.chunkX, request.chunkZ, request.revision);
    chunk.synchronousBuildMs = performance.now() - started;
    return chunk;
  }

  dispose(): void {
    this.disposed = true;
    this.stopWorker(new Error('City source disposed'));
    this.generator.dispose();
  }
}

const yieldToBrowser = (): Promise<void> => new Promise((resolve) => {
  setTimeout(resolve, 0);
});

/**
 * One chunk is produced per asynchronous task. Geometry creation remains on the main thread,
 * but the streamer can cancel queued work and never generates the whole city in a physics tick.
 */
export class InlineChunkSource implements ChunkSource {
  private readonly generator: ChunkGenerator | DragonspineChunkGenerator | ForgeChunkGenerator | KineticChunkGenerator | MorphChunkGenerator;
  private disposed = false;

  public constructor(private readonly settings: WorldSettings) {
    this.generator = isStreamTheme(settings.theme) ? new MorphChunkGenerator(settings) :
      settings.theme === 'kinetic-city' ? new KineticChunkGenerator(settings) :
      settings.theme === 'worldforge' ? new ForgeChunkGenerator(settings) :
      settings.theme === 'dragonspine' ? new DragonspineChunkGenerator(settings) : new ChunkGenerator(settings);
  }

  public async generate(request: ChunkSourceRequest): Promise<GeneratedChunk> {
    await yieldToBrowser();
    const span = this.settings.dragonSpans ? (await kineticLibrary()).find(m => m.id === 'sky-arch') : undefined;
    if (this.disposed) throw new Error('Chunk source was disposed before generation started.');
    const started = performance.now();
    const chunk = this.generator instanceof DragonspineChunkGenerator
      ? this.generator.generate(request.chunkX, request.chunkZ, request.revision, span)
      : await this.generator.generate(request.chunkX, request.chunkZ, request.revision);
    chunk.synchronousBuildMs = performance.now() - started;
    return chunk;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.generator.dispose();
  }
}
