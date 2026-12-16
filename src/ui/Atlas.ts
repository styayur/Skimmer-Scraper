import { t } from '../i18n';
import { orbit, skyColors, type Sky, type Interworld } from '../game/interworld';

const names = {
  city: 'ui.sakuraMegacity',
  'silk-expanse': 'ui.silk',
  'luminous-subterra': 'ui.subterra',
  'celestial-archipelago': 'ui.celestial',
  'vertical-core': 'tide.core',
  'verdant-abyss': 'tide.abyss',
  worldforge: 'ui.worldforge',
  'kinetic-city': 'ui.kineticCity',
  dragonspine: 'ui.dragonspine',
} as const;
export const skyName = (sky: Sky) => t(names[sky]);
const accent = (sky: Sky) => '#' + skyColors[sky].toString(16).padStart(6, '0');
const memory = 'skimmer-scraper.tide.v1';

export class Atlas {
  private readonly hint = document.getElementById('tide-hint')!;
  private readonly veil = document.getElementById('tide-veil')!;
  private readonly found = new Set<Sky>();
  private readonly grid = document.getElementById('atlas')!;
  private readonly count = document.getElementById('atlas-count')!;
  private readonly panel = document.getElementById('world-panel')!;
  private last = '';
  private fade?: number;

  constructor(current: () => Sky | null, choose: (id: Sky) => void, catalog: boolean) {
    try {
      const saved = JSON.parse(localStorage.getItem(memory) ?? '[]');
      if (Array.isArray(saved)) for (const id of orbit) if (saved.includes(id)) this.found.add(id);
    } catch {}
    const cards = orbit.map((id) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.sky = id;
      button.style.setProperty('--ink', accent(id));
      const picture = document.createElement('img');
      picture.src = './previews/atlas-' + id + '.jpg';
      picture.alt = '';
      const name = document.createElement('strong');
      name.textContent = skyName(id);
      button.append(picture, name);
      button.addEventListener('click', () => choose(id));
      this.grid.append(button);
      return button;
    });
    const advanced = document.getElementById('atlas-library')!;
    const openLibrary = () => {
      document.getElementById('world-catalog-filter')!.focus({ preventScroll: true });
      this.panel.querySelector('.world-catalog')!.scrollIntoView({ block: 'start' });
    };
    advanced.addEventListener('click', openLibrary);
    this.panel.addEventListener('skimmer:open', () => {
      const id = current();
      const active = cards.find((b) => b.dataset.sky === id) ?? cards[0]!;
      this.count.textContent = t('tide.visited', { n: this.found.size });
      for (const [i, b] of cards.entries()) {
        b.toggleAttribute('data-panel-focus', b === active);
        b.toggleAttribute('data-found', this.found.has(orbit[i]!));
        b.setAttribute('aria-current', String(orbit[i] === id));
      }
      this.panel.scrollTop = 0;
      if (catalog) {
        catalog = false;
        requestAnimationFrame(openLibrary);
      }
    });
    this.grid.addEventListener('keydown', (ev) => {
      if (!ev.key.startsWith('Arrow')) return;
      ev.preventDefault();
      moveInAtlas(document.activeElement as HTMLElement, ev.key.slice(5).toLowerCase());
    });
  }

  discover(id: Sky) {
    this.found.add(id);
    try {
      localStorage.setItem(memory, JSON.stringify([...this.found]));
    } catch {}
  }

  tunnel(sky: Sky, reduced: boolean) {
    clearTimeout(this.fade);
    this.veil.hidden = false;
    this.veil.style.setProperty('--ink', accent(sky));
    this.veil.classList.toggle('calm', reduced);
    this.veil.classList.remove('arrived');
    this.veil.querySelector('strong')!.textContent = skyName(sky);
  }

  arrive() {
    this.veil.classList.add('arrived');
    this.fade = window.setTimeout(() => {
      this.veil.hidden = true;
    }, 540);
  }

  update(trip: Interworld, flying: boolean, pad: boolean) {
    const gate = flying && trip.gate;
    const key = gate ? [gate.destination, gate.armed, gate.struck, pad].join('/') : '';
    if (key === this.last) return;
    this.last = key;
    this.hint.hidden = !gate;
    if (!gate) return;
    const stars = this.hint.querySelector('i')!;
    stars.textContent = '◆'.repeat(gate.struck) + '◇'.repeat(3 - gate.struck);
    this.hint.style.setProperty('--ink', accent(gate.destination));
    this.hint.querySelector('strong')!.textContent = skyName(gate.destination);
    this.hint.querySelector('kbd')!.textContent = pad ? 'A' : 'J';
    this.hint.querySelector('span')!.textContent = t(gate.armed ? 'tide.armed' : 'tide.arm');
    this.hint.classList.toggle('open', gate.armed);
  }
}

export function moveInAtlas(from: HTMLElement, direction: string) {
  const cards = [...from.parentElement!.querySelectorAll<HTMLElement>('[data-sky]')];
  const columns = cards.filter((c) => c.offsetTop === cards[0]!.offsetTop).length;
  const next =
    cards.indexOf(from) +
    (direction === 'down' ? columns : direction === 'up' ? -columns : direction === 'left' ? -1 : 1);
  const target = cards[next] ?? document.getElementById(next < 0 ? 'world-close' : 'atlas-library')!;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'nearest' });
}
