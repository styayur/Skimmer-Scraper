import city from './pin.json';
import canyon from './verdant-pin.json';

export const districts = [
  { key: 'verdant-abyss', folder: 'verdant-abyss', id: 'verdant-abyss', title: 'Verdant Abyss',
    name: 'verdant.name', description: 'verdant.description', hash: canyon.manifestSha256 },
  { key: 'vertical-core', folder: 'metropolis', id: 'kinetic-metropolis', title: 'Vertical Core',
    name: 'metropolis.name', description: 'metropolis.description', hash: city.manifestSha256 },
] as const;

export type District = typeof districts[number];

// Keep the original storage key and bare manifest digest readable across upgrades.
const visit = 'skimmer-scraper.metropolis.v1';
const visual = (hash: string) => 'skimmer-scraper.visual.' + hash;

export function startingDistrict(params: URLSearchParams, storage: Storage): District | undefined {
  if (params.has('district')) return districts.find(d => d.key === params.get('district'));
  if (params.has('theme') || params.has('catalog') || params.has('seed')) return;
  const saved = storage.getItem(visit);
  return districts.find(d => d.hash === saved);
}

export function hybridEnabled(world: District, params: URLSearchParams, storage: Storage): boolean {
  return (params.get('visual') ?? storage.getItem(visual(world.hash))) !== 'mesh';
}

export function saveDistrict(storage: Storage, hash: string, hybrid: boolean, explicit: boolean): void {
  if (!districts.some(d => d.hash === hash)) throw Error('Unrecognized district');
  if (!explicit && storage.getItem(visit) !== hash) return;
  storage.setItem(visual(hash), hybrid ? 'hybrid' : 'mesh');
  if (explicit) storage.setItem(visit, hash);
}

export function clearDistrict(storage: Storage): void { storage.removeItem(visit); }
