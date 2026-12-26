import { afterEach, expect, it, vi } from 'vitest';
import type { WorldLibrary } from '../../src/platform/worldLibrary';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

for (const [language, names] of [
  ['zh-CN', ['铜岸港', '雪融长谷', '天穹群岛', '丝域', '光脉地窟']],
  ['en-US', ['Copper Quays', 'Snowmelt Reach', 'Celestial Archipelago', 'Silk Expanse', 'Luminous Subterra']],
] as const) {
  it('names versioned links without replacing existing titles in ' + language, async () => {
    vi.stubGlobal('navigator', { language });
    const title = { textContent: '' };
    const button = { addEventListener: vi.fn(), setAttribute: vi.fn() };
    vi.stubGlobal('document', { getElementById: (id: string) => id === 'title-world-name' ? title : button });
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() });
    const { WorldCatalog } = await import('../../src/ui/WorldCatalog');
    const catalog = new WorldCatalog({} as WorldLibrary, vi.fn(), vi.fn(), vi.fn(), vi.fn(), vi.fn(), vi.fn());
    ['estuary', 'snowmelt', 'celestial-archipelago', 'silk-expanse', 'luminous-subterra'].forEach((name, i) => {
      catalog.visit('builtin:v2w091-' + name);
      expect(title.textContent).toBe(names[i] + ' · V2Wpro 0.9.1');
    });
    catalog.visit('builtin:silk-expanse');
    expect(title.textContent).toBe(names[3]);
    for (const id of ['local:v2w091-estuary', 'builtin:v2w091-unknown', 'builtin:v2w092-snowmelt']) {
      catalog.visit(id, 'Saved name');
      expect(title.textContent).toBe('Saved name');
    }
  });
}
