import { hudPreset, type HudPreferences, type HudPreset } from '../game/preferences';

export type HudToggle = 'subtitles' | 'companions' | 'telemetry';

export class HudSettings {
  private readonly app = document.getElementById('app')!;
  private readonly preset = document.getElementById('hud-preset') as HTMLSelectElement;
  private readonly toggles = ['subtitles', 'companions', 'telemetry'] as const;

  public constructor(private value: HudPreferences, private readonly save: (value: HudPreferences) => void) {
    this.preset.addEventListener('change', () => this.update(hudPreset(this.preset.value as HudPreset)));
    for (const key of this.toggles) {
      document.getElementById(`hud-${key}`)!.addEventListener('change', () => this.toggle(key));
    }
    this.render();
  }

  public toggle(key: HudToggle): void {
    this.update({ ...this.value, [key]: !this.value[key] });
  }

  private update(value: HudPreferences): void {
    this.value = value;
    this.save(value);
    this.render();
  }

  private render(): void {
    this.app.dataset.hud = this.value.preset;
    this.preset.value = this.value.preset;
    for (const key of this.toggles) {
      this.app.dataset[key] = String(this.value[key]);
      (document.getElementById(`hud-${key}`) as HTMLInputElement).checked = this.value[key];
    }
  }
}
