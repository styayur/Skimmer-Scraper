import { t } from '../i18n';
import type { WorldLibrary } from '../platform/worldLibrary';
import { partnerFromSearch, partnerWorlds } from '../platform/partnerWorlds';
import { libraryPacks, nativePacksAvailable } from '../platform/worldPacks';
import { motionCompatibility } from '../world/imports/motionCompatibility';
import { districts, type District } from '../world/hybrid/districts';

interface Entry {
  id: string;
  name: string;
  source: string;
  detail: string;
  district?: District;
  inspect: () => void | Promise<void>;
}

const historyKey = 'skimmer-scraper.world-catalog.v1';

export class WorldCatalog {
  private readonly panel = document.getElementById('world-panel')!;
  private readonly select = document.getElementById('world-catalog-select') as HTMLSelectElement;
  private readonly filter = document.getElementById('world-catalog-filter') as HTMLSelectElement;
  private readonly detail = document.getElementById('world-catalog-detail')!;
  private readonly preview = document.getElementById('world-catalog-preview') as HTMLImageElement;
  private readonly favorite = document.getElementById('world-catalog-favorite') as HTMLButtonElement;
  private readonly open = document.getElementById('world-catalog-open') as HTMLButtonElement;
  private entries: Entry[] = [];
  private history: { favorites: string[]; recent: string[] } = { favorites: [], recent: [] };
  private generation = 0;
  private request = 0;
  private initialSelection = partnerFromSearch(location.search)?.id;

  public constructor(
    private readonly store: WorldLibrary,
    private readonly inspectSaved: (id: string) => Promise<void>,
    private readonly inspectPack: (id: string) => Promise<void>,
    private readonly openDistrict: (district: District) => Promise<void>,
    private readonly cancelDistrict: () => void,
  ) {
    try {
      const saved = JSON.parse(localStorage.getItem(historyKey) ?? 'null');
      for (const key of ['favorites', 'recent'] as const) {
        if (Array.isArray(saved?.[key])) this.history[key] = [...new Set<string>(
          saved[key].filter((id: unknown) => typeof id === 'string' && id.length <= 160),
        )].slice(0, 64);
      }
    } catch {}
    this.panel.addEventListener('skimmer:open', () => { void this.refresh(); });
    this.panel.addEventListener('skimmer:close', () => this.cancel());
    this.panel.addEventListener('skimmer:library-changed', () => { void this.refresh(); });
    this.filter.addEventListener('change', () => this.render());
    this.select.addEventListener('change', () => this.showSelection());
    this.favorite.addEventListener('click', () => {
      const id = this.select.value;
      if (!id) return;
      this.history.favorites = this.history.favorites.includes(id)
        ? this.history.favorites.filter(value => value !== id)
        : [...this.history.favorites, id].slice(-64);
      this.save();
      this.render();
    });
    this.open.addEventListener('click', async () => {
      const entry = this.entries.find(item => item.id === this.select.value);
      if (!entry) return;
      const request = ++this.request;
      this.open.disabled = true;
      if (entry.district) this.detail.textContent = t('district.loading', {world: entry.name});
      try { await entry.inspect(); }
      catch {
        if (request === this.request) this.detail.textContent = entry.district
          ? t('metropolis.failed') : t('worldImportPanel.couldNotReadTheLocalWorld');
      }
      finally { if (request === this.request) this.open.disabled = !this.select.value; }
    });
    document.getElementById('world-catalog-import')!.addEventListener('click', () => {
      const library = document.getElementById('local-world-library') as HTMLDetailsElement;
      library.open = true;
      document.getElementById('local-world-file')!.focus();
    });
  }

  public visit(id: string): void {
    const partner = partnerWorlds.find(world => id === 'local:' + world.sha256);
    if (partner) id = 'partner:' + partner.id;
    this.history.recent = [id, ...this.history.recent.filter(value => value !== id)].slice(0, 32);
    this.save();
  }

  private save(): void {
    try { localStorage.setItem(historyKey, JSON.stringify(this.history)); } catch {}
  }

  private async refresh(): Promise<void> {
    const generation = ++this.generation;
    const theme = document.getElementById('world-theme') as HTMLSelectElement;
    const entries: Entry[] = [...theme.options].map(option => ({
      id: 'builtin:' + option.value, name: option.text, source: t('aperture.builtin'),
      detail: t('aperture.generatedWorld'),
      inspect: () => {
        theme.value = option.value;
        theme.dispatchEvent(new Event('change'));
        theme.focus();
      },
    }));
    entries.unshift(...districts.map(district => ({
      id: 'district:' + district.key, name: t(district.name), source: t('aperture.builtin'),
      detail: t(district.description), district, inspect: () => this.openDistrict(district),
    })));
    for (const world of partnerWorlds) entries.push({
      id: 'partner:' + world.id, name: t(world.label), source: 'V2Wpro',
      detail: `${world.bytes.toLocaleString()} B · SHA-256 ${world.sha256}`,
      inspect: () => {
        const panel = document.getElementById('partner-world-catalog') as HTMLDetailsElement;
        const selected = document.getElementById('partner-world-select') as HTMLSelectElement;
        panel.open = true;
        selected.value = world.id;
        selected.dispatchEvent(new Event('change'));
        document.getElementById('partner-world-import')!.focus();
      },
    });
    const results = await Promise.allSettled([this.store.list(), nativePacksAvailable() ? libraryPacks() : Promise.resolve([])]);
    if (generation !== this.generation) return;
    if (results[0].status === 'fulfilled') for (const manifest of results[0].value) entries.push({
      id: 'local:' + manifest.id, name: manifest.name, source: t('aperture.onDevice'),
      detail: [
        manifest.catalog && `${manifest.catalog.id} v${manifest.catalog.version} · ${manifest.catalog.author} · ${manifest.catalog.license} · ${manifest.catalog.source}`,
        `${motionCompatibility(manifest).engine} · ${manifest.bytes.toLocaleString()} B · ${manifest.collisionTriangles.toLocaleString()} △ · SHA-256 ${manifest.id}`,
      ].filter(Boolean).join(' · '),
      inspect: () => this.inspectSaved(manifest.id),
    });
    if (results[1].status === 'fulfilled') for (const item of results[1].value) entries.push({
      id: 'pack:' + item.id, name: item.id, source: t('aperture.pack'),
      detail: item.pack ? `${item.pack.license} · ${item.pack.packVersion}` : t('worldPackPanel.incompatibleRepairRecommended'),
      inspect: () => this.inspectPack(item.id),
    });
    this.entries = entries;
    this.render();
    if (results.some(result => result.status === 'rejected')) this.detail.textContent += ' · ' + t('worldImportPanel.sessionOnly');
  }

  private render(): void {
    const previous = this.initialSelection ? 'partner:' + this.initialSelection : this.select.value;
    this.initialSelection = undefined;
    const ids = this.filter.value === 'favorites' ? this.history.favorites
      : this.filter.value === 'recent' ? this.history.recent : null;
    const entries = ids ? ids.flatMap(id => this.entries.filter(entry => entry.id === id)) : this.entries;
    this.select.replaceChildren(...entries.map(entry => new Option(
      `${this.history.favorites.includes(entry.id) ? '★ ' : ''}${entry.name} · ${entry.source}`, entry.id,
    )));
    this.select.value = entries.some(entry => entry.id === previous) ? previous : entries[0]?.id ?? '';
    this.showSelection();
  }

  private cancel(): void {
    ++this.request;
    this.cancelDistrict();
  }

  private showSelection(): void {
    this.cancel();
    const entry = this.entries.find(item => item.id === this.select.value);
    this.preview.hidden = !entry?.district;
    if (entry?.district) {
      this.preview.src = './previews/' + entry.district.key + '.jpg';
      this.preview.dataset.district = entry.district.key;
    } else this.preview.removeAttribute('src');
    this.open.textContent = t(entry?.district ? 'district.open' : 'aperture.inspect');
    this.detail.textContent = entry?.detail ?? t('aperture.emptyLibrary');
    this.open.disabled = this.favorite.disabled = !entry;
    this.favorite.setAttribute('aria-pressed', String(this.history.favorites.includes(this.select.value)));
  }
}
