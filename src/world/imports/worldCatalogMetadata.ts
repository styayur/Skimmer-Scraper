export interface WorldCatalogMetadata {
  id: string;
  version: string;
  author: string;
  source: string;
  license: string;
  seed: number;
  geometry: 'static';
  coordinates: 'RH-Y-up-meters';
  environment?: { sky: string; stone: string; accent: string; light: number };
}

export function readWorldCatalogMetadata(value: unknown): WorldCatalogMetadata | undefined {
  if (!value || typeof value !== 'object') return;
  const data = value as Record<string, unknown>;
  const text = (key: string, limit: number): boolean =>
    typeof data[key] === 'string' && data[key].length > 0 && data[key].length <= limit;
  if (!text('id', 64) || !/^[a-z0-9][a-z0-9-]*$/.test(data.id as string)
    || !text('version', 64) || !text('author', 160) || !text('source', 2048) || !text('license', 256)
    || !Number.isInteger(data.seed) || (data.seed as number) < 0 || (data.seed as number) > 4294967295
    || data.geometry !== 'static' || data.coordinates !== 'RH-Y-up-meters') return;
  const metadata: WorldCatalogMetadata = {
    id: data.id as string, version: data.version as string, author: data.author as string,
    source: data.source as string, license: data.license as string, seed: data.seed as number,
    geometry: 'static', coordinates: 'RH-Y-up-meters',
  };
  const environment = data.environment as Record<string, unknown> | undefined;
  if (environment && typeof environment === 'object'
    && ['sky', 'stone', 'accent'].every(key => typeof environment[key] === 'string'
      && /^#[a-fA-F0-9]{6}$/.test(environment[key] as string))
    && typeof environment.light === 'number' && environment.light >= 0.05 && environment.light <= 8) {
    metadata.environment = {
      sky: environment.sky as string, stone: environment.stone as string,
      accent: environment.accent as string, light: environment.light,
    };
  }
  return metadata;
}
