import type { Sky } from '../game/interworld';
import { districts } from './hybrid/districts';
import type { importDistrict } from './hybrid/importDistrict';
import type { ImportedWorldAdapter } from './imports/importedWorldAdapter';
import type { ChunkRevisionHistory } from './chunkRevisionHistory';
import type { WorldStreamer } from './worldStreamer';
import { GENERATOR_VERSION, resolveWorldSettings, type WorldSettings } from './worldConfig';

interface Destination {
  world: WorldStreamer | ImportedWorldAdapter;
  memory: ChunkRevisionHistory | null;
}

// The live world remains the owner of motion until take(). At most one
// pending world, including a keyed cancellation for a late route change.
export class SkyTransfer {
  private pending?: { sky: Sky; controller: AbortController; ready: Promise<Destination | null> };

  constructor(
    private readonly generate: (settings: WorldSettings) => {
      world: WorldStreamer;
      memory: ChunkRevisionHistory | null;
    },
    private readonly load: (
      district: (typeof districts)[number],
      signal: AbortSignal,
    ) => ReturnType<typeof importDistrict>,
  ) {}

  cancel() {
    const old = this.pending;
    this.pending = undefined;
    if (old) {
      old.controller.abort();
      void old.ready.then((next) => next?.world.dispose());
    }
  }

  prepare(sky: Sky, base: WorldSettings) {
    if (this.pending?.sky === sky) return;
    this.cancel();
    const controller = new AbortController();
    const ready = this.stage(sky, base, controller.signal).catch(() => null);
    this.pending = { sky, controller, ready };
  }

  private async stage(sky: Sky, base: WorldSettings, signal: AbortSignal): Promise<Destination> {
    if (sky === 'vertical-core' || sky === 'verdant-abyss') {
      const district = districts.find((d) => d.key === sky)!;
      const timer = setTimeout(() => {
        if (this.pending?.controller.signal === signal) this.cancel();
      }, 22_000);
      try {
        return { world: await this.load(district, signal), memory: null };
      } finally {
        clearTimeout(timer);
      }
    }
    const settings = resolveWorldSettings({
      seed: base.seedText,
      mode: base.mode,
      generatorVersion: GENERATOR_VERSION,
    });
    if (sky !== 'city') settings.theme = sky;
    if (sky === 'dragonspine') settings.dragonSpans = true;
    const next = this.generate(settings);
    try {
      await next.world.prime(undefined, 20000, signal);
      return next;
    } catch (error) {
      next.world.dispose();
      throw error;
    }
  }

  async take(sky: Sky, base: WorldSettings) {
    this.prepare(sky, base);
    const pending = this.pending!;
    const next = await pending.ready;
    if (this.pending !== pending) return null;
    this.pending = undefined;
    if (next && !next.world.isCollisionCovered(next.world.getDefaultSpawn().position)) {
      next.world.dispose();
      return null;
    }
    return next;
  }
}
