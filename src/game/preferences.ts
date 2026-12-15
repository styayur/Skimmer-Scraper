import type { CameraMode, VisualStimulation } from '../config/experience';
export type { CameraMode } from '../config/experience';

export type HudPreset = 'immersive' | 'minimal' | 'full';
export interface HudPreferences {
  preset: HudPreset;
  subtitles: boolean;
  companions: boolean;
  telemetry: boolean;
}

export const hudPreset = (preset: HudPreset): HudPreferences => ({
  preset, subtitles: preset === 'full', companions: preset === 'full', telemetry: preset === 'full',
});

export interface GamePreferences {
  cameraMode: CameraMode;
  visualStimulation: VisualStimulation;
  recordingHintDismissed: boolean;
  hud: HudPreferences;
}

const KEY = 'skimmer-scraper.preferences.v2';

export const DEFAULT_PREFERENCES: GamePreferences = Object.freeze({
  cameraMode: 'chase',
  visualStimulation: 'standard',
  recordingHintDismissed: false,
  hud: Object.freeze(hudPreset('immersive')),
});

export const loadPreferences = (storage: Storage = window.localStorage): GamePreferences => {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<Omit<GamePreferences, 'cameraMode'>> & { cameraMode?: string };
    const preferences: GamePreferences = {
      cameraMode: parsed.cameraMode === 'panorama' || parsed.cameraMode === 'wing' ? parsed.cameraMode :
        parsed.cameraMode === 'cockpit' || parsed.cameraMode === 'nose' ? 'cockpit' : 'chase',
      visualStimulation: parsed.visualStimulation === 'reduced' ? 'reduced' : 'standard',
      recordingHintDismissed: parsed.recordingHintDismissed === true,
      hud: readHudPreferences(parsed.hud),
    };
    if (parsed.cameraMode === 'nose') savePreferences(preferences, storage);
    return preferences;
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
};

function readHudPreferences(value: unknown): HudPreferences {
  if (!value || typeof value !== 'object') return hudPreset('full');
  const saved = value as Partial<HudPreferences>;
  const preset = saved.preset === 'full' || saved.preset === 'minimal' ? saved.preset : 'immersive';
  const defaults = hudPreset(preset);
  return {
    preset,
    subtitles: typeof saved.subtitles === 'boolean' ? saved.subtitles : defaults.subtitles,
    companions: typeof saved.companions === 'boolean' ? saved.companions : defaults.companions,
    telemetry: typeof saved.telemetry === 'boolean' ? saved.telemetry : defaults.telemetry,
  };
}

export const savePreferences = (
  preferences: GamePreferences,
  storage: Storage = window.localStorage,
): void => {
  try {
    storage.setItem(KEY, JSON.stringify(preferences));
  } catch {
    // Preferences are optional and must never prevent play.
  }
};

