import { localizeDiagnostic } from '../i18n/diagnostics';
import { t } from '../i18n';
import type { CameraMode } from '../config/experience';
import { formatTime } from '../game/storage';
import type { WorldMode, WorldSettings } from '../world/worldConfig';
import { GENERATOR_VERSION, WORLD_PRESET_OPTIONS } from '../world/worldConfig';

export interface FlightHudSnapshot {
  runTime: number;
  best: number;
  speed: number;
  altitude: number;
  boosting: boolean;
}

export interface SurfaceHudSnapshot {
  graceSeconds?: number;
  freeFlight?: boolean;
  shieldContact?: boolean;
  distance: number | null;
  grace: number;
  locked: boolean;
  proximity: number;
  zone: 'detached' | 'near' | 'strong' | 'extreme';
  prototype?: boolean;
  buffering?: boolean;
}

export interface FailureSnapshot {
  title: string;
  reason: string;
  runTime: number;
  best: number;
  isNewBest: boolean;
}

export interface ModelListItem {
  id: string;
  name: string;
  meta: string;
  tag: string;
}

export interface GameUIHooks {
  onMuteToggle(): boolean;
  onQualityChange(): string;
  onImportModel(file: File): void;
  onSelectModel(id: string): void;
  onRemoveModel(): void;
  onRotateModel(): void;
  onVisualStimulationToggle(): boolean;
  onCameraSelect(view: CameraMode): void;
  onRecordingHintDismiss(): void;
  onWorldApply(seed: string, mode: WorldMode, upgrade?: boolean): void;
  onWorldRandom(): string;
  onWorldCopySeed(seed: string): void;
  onWorldReset(): { seed: string; mode: WorldMode };
}

const required = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing required element #${id}.`);
  return element as T;
};

function updateHudText(element: HTMLElement, value: string): void {
  if (element.textContent !== value) element.textContent = value;
}

function updateMeterAttribute(meter: HTMLElement, name: string, value: string): void {
  if (meter.getAttribute(name) !== value) meter.setAttribute(name, value);
}

export class GameUI {
  private readonly titleScreen = required<HTMLElement>('title-screen');
  private readonly loadingScreen = required<HTMLElement>('loading-screen');
  private readonly loadingCopy = required<HTMLElement>('loading-copy');
  private readonly hud = required<HTMLElement>('hud');
  private readonly failScreen = required<HTMLElement>('fail-screen');
  private readonly webglError = required<HTMLElement>('webgl-error');
  private readonly errorMessage = required<HTMLElement>('error-message');
  private readonly hudTimer = required<HTMLElement>('hud-timer');
  private readonly hudBest = required<HTMLElement>('hud-best');
  private readonly hudSpeed = required<HTMLElement>('hud-speed');
  private readonly hudAltitude = required<HTMLElement>('hud-altitude');
  private readonly surfaceStatus = required<HTMLElement>('surface-status');
  private readonly surfaceState = required<HTMLElement>('surface-state');
  private readonly surfaceDistance = required<HTMLElement>('surface-distance');
  private readonly graceValue = required<HTMLElement>('grace-value');
  private readonly graceBar = required<HTMLElement>('grace-bar');
  private readonly graceMeter = this.graceBar.parentElement as HTMLElement;
  private readonly flightStatus = required<HTMLElement>('flight-status');
  private readonly failTitle = required<HTMLElement>('fail-title');
  private readonly failReason = required<HTMLElement>('fail-reason');
  private readonly failTime = required<HTMLElement>('fail-time');
  private readonly failBest = required<HTMLElement>('fail-best');
  private readonly newBestBadge = required<HTMLElement>('new-best-badge');
  private readonly modelList = required<HTMLElement>('model-list');
  private readonly modelNote = required<HTMLElement>('model-note');
  private readonly removeModelButton = required<HTMLButtonElement>('remove-model-button');
  private readonly rotateModelButton = required<HTMLButtonElement>('rotate-model-button');
  private readonly modelFile = required<HTMLInputElement>('model-file');
  private readonly muteButton = required<HTMLButtonElement>('mute-button');
  private readonly qualityButton = required<HTMLButtonElement>('quality-button');
  private readonly effectsButton = required<HTMLButtonElement>('effects-button');
  private readonly cameraButton = required<HTMLButtonElement>('camera-button');
  private readonly cameraSelect = required<HTMLSelectElement>('camera-mode');
  private readonly hudView = required<HTMLElement>('hud-view');
  private readonly cockpitFrame = required<HTMLElement>('cockpit-frame');
  private readonly recordHint = required<HTMLElement>('record-hint');
  private readonly worldSeedInput = required<HTMLInputElement>('world-seed-input');
  private readonly worldModeSelect = required<HTMLSelectElement>('world-mode-select');
  private readonly worldLegacy = required<HTMLElement>('world-legacy');
  private readonly worldLegacyNote = required<HTMLElement>('world-legacy-note');
  private readonly toast = required<HTMLElement>('toast');
  private toastTimer: number | undefined;
  private currentModels: ModelListItem[] = [];
  private selectedModelId = 'procedural';

  public constructor(private readonly hooks: GameUIHooks) {
    required<HTMLButtonElement>('import-model-button').addEventListener('click', () => this.modelFile.click());
    this.removeModelButton.addEventListener('click', hooks.onRemoveModel);
    this.rotateModelButton.addEventListener('click', hooks.onRotateModel);
    this.modelFile.addEventListener('change', () => {
      const file = this.modelFile.files?.[0];
      if (file) hooks.onImportModel(file);
      this.modelFile.value = '';
    });
    this.muteButton.addEventListener('click', () => {
      const muted = hooks.onMuteToggle();
      this.setMuted(muted);
    });
    this.qualityButton.addEventListener('click', () => {
      const label = hooks.onQualityChange();
      this.qualityButton.textContent = t('gameUI.qualityLabel', { label });
    });
    this.effectsButton.addEventListener('click', () => {
      const reduced = hooks.onVisualStimulationToggle();
      this.setVisualStimulation(reduced);
    });
    this.cameraSelect.addEventListener('change', () => hooks.onCameraSelect(
      this.cameraSelect.value === 'cockpit' ? 'cockpit' : 'chase',
    ));
    required<HTMLButtonElement>('record-hint-close').addEventListener('click', () => {
      hooks.onRecordingHintDismiss();
      this.setRecordingHintVisible(false);
    });
    required<HTMLFormElement>('world-form').addEventListener('submit', (event) => {
      event.preventDefault();
      hooks.onWorldApply(
        this.worldSeedInput.value,
        this.worldModeSelect.value as WorldMode,
      );
    });
    required('world-upgrade').addEventListener('click', () => {
      hooks.onWorldApply(this.worldSeedInput.value, this.worldModeSelect.value as WorldMode, true);
    });
    required<HTMLButtonElement>('world-random').addEventListener('click', () => {
      this.worldSeedInput.value = hooks.onWorldRandom();
    });
    required<HTMLButtonElement>('world-copy-seed').addEventListener('click', () => {
      hooks.onWorldCopySeed(this.worldSeedInput.value);
    });
    required<HTMLButtonElement>('world-reset').addEventListener('click', () => {
      const reset = hooks.onWorldReset();
      this.worldSeedInput.value = reset.seed;
      this.worldModeSelect.value = reset.mode;
    });
    required<HTMLButtonElement>('reload-button').addEventListener('click', () => window.location.reload());
  }

  public get canInteract(): boolean {
    return Boolean(this.loadingScreen.hidden && this.webglError.hidden);
  }

  public finishLoading(): void {
    this.loadingScreen.hidden = true;
  }

  public showLoading(copy: string): void {
    this.loadingCopy.textContent = copy;
    this.loadingScreen.hidden = false;
  }

  public setLoadingCopy(copy: string): void {
    this.loadingCopy.textContent = copy;
  }

  public setBest(seconds: number): void {
    const formatted = formatTime(seconds);
    this.hudBest.textContent = formatted;
    this.failBest.textContent = formatted;
  }
  public showTitle(): void {
    this.titleScreen.hidden = false;
    this.hud.hidden = true;
    this.failScreen.hidden = true;
    required('start-button').focus({ preventScroll: true });
  }

  public showFlight(): void {
    this.titleScreen.hidden = true;
    this.failScreen.hidden = true;
    this.hud.hidden = false;
    (document.activeElement as HTMLElement | null)?.blur();
  }

  public showFailure(snapshot: FailureSnapshot): void {
    this.hud.hidden = true;
    this.titleScreen.hidden = true;
    this.failScreen.hidden = false;
    this.failTitle.textContent = snapshot.title;
    this.failReason.textContent = snapshot.reason;
    this.failTime.textContent = formatTime(snapshot.runTime);
    this.failBest.textContent = formatTime(snapshot.best);
    this.newBestBadge.hidden = !snapshot.isNewBest;
    required<HTMLButtonElement>('retry-button').focus({ preventScroll: true });
  }

  public updateFlight(snapshot: FlightHudSnapshot): void {
    updateHudText(this.hudTimer, formatTime(snapshot.runTime));
    updateHudText(this.hudBest, formatTime(snapshot.best));
    updateHudText(this.hudSpeed, String(Math.round(snapshot.speed)).padStart(3, '0'));
    updateHudText(this.hudAltitude, String(Math.max(0, Math.round(snapshot.altitude))).padStart(3, '0'));
    this.hudSpeed.parentElement?.classList.toggle('is-boosting', snapshot.boosting);
  }

  public updateSurface(snapshot: SurfaceHudSnapshot): void {
    const graceSeconds = snapshot.graceSeconds ?? 5;
    const grace = snapshot.grace.toFixed(2);
    const gracePercent = Math.max(0, Math.min(1, snapshot.grace / graceSeconds));
    updateMeterAttribute(this.graceMeter, 'aria-valuemax', String(graceSeconds));
    const app = document.getElementById('app');
    app?.classList.toggle('is-free-flight', Boolean(snapshot.freeFlight));
    this.graceBar.style.transform = `scaleX(${gracePercent})`;
    updateHudText(this.graceValue, `${grace}s`);
    updateMeterAttribute(this.graceMeter, 'aria-valuenow', grace);
    updateHudText(this.surfaceDistance, snapshot.distance === null ? '-- m' : `${snapshot.distance.toFixed(1)} m`);
    const intensity = Math.max(0, Math.min(1, snapshot.proximity)).toFixed(4);
    if (app && app.style.getPropertyValue('--proximity-intensity') !== intensity) {
      app.style.setProperty('--proximity-intensity', intensity);
    }
    const buffering = Boolean(snapshot.buffering);
    this.surfaceStatus.classList.toggle('is-locked', snapshot.locked && !buffering);
    this.surfaceStatus.classList.toggle('is-warning', !snapshot.freeFlight && !snapshot.locked && !snapshot.prototype && !buffering);
    this.surfaceStatus.classList.toggle('is-strong', snapshot.zone === 'strong' && !buffering);
    this.surfaceStatus.classList.toggle('is-extreme', snapshot.zone === 'extreme' && !buffering);
    this.surfaceStatus.classList.toggle('is-buffering', buffering);
    app?.classList.toggle('is-danger', !snapshot.freeFlight && !buffering && !snapshot.locked && !snapshot.prototype && snapshot.grace < 2.4);
    app?.classList.toggle('is-buffering', buffering);
    const critical = String(buffering || snapshot.shieldContact === true
      || (!snapshot.freeFlight && !snapshot.locked && !snapshot.prototype)
      || snapshot.zone === 'extreme');
    if (this.hud.dataset.critical !== critical) this.hud.dataset.critical = critical;
    if (buffering) {
      updateHudText(this.surfaceState, t('gameUI.worldStreaming'));
      updateHudText(this.flightStatus, t('gameUI.loadingTheCityAheadSurvivalTimerPaused'));
    } else if (snapshot.freeFlight) {
      updateHudText(this.surfaceState, t('gameUI.freeFlight'));
      updateHudText(this.flightStatus, snapshot.shieldContact ? t('gameUI.shieldAbsorbedTheImpact') : '');
    } else if (snapshot.prototype) {
      updateHudText(this.surfaceState, t('ui.surfaceModelPending'));
      updateHudText(this.flightStatus, t('ui.prototypeFlightProximityRulesPending'));
    } else if (snapshot.zone === 'extreme') {
      updateHudText(this.surfaceState, t('gameUI.razorLine'));
      updateHudText(this.flightStatus, t('gameUI.extremelyCloseEaseOffToKeepYour'));
    } else if (snapshot.zone === 'strong') {
      updateHudText(this.surfaceState, t('gameUI.closeVector'));
      updateHudText(this.flightStatus, t('gameUI.closeToSurfaceWindAndTrailsIntensifying'));
    } else if (snapshot.locked) {
      updateHudText(this.surfaceState, t('gameUI.surfaceLock'));
      updateHudText(this.flightStatus, t('gameUI.surfaceLockedHoldThisLine'));
    } else {
      updateHudText(this.surfaceState, t('gameUI.surfaceLost'));
      updateHudText(this.flightStatus, t('gameUI.clearOfAllSurfacesReturnToCover'));
    }
    this.surfaceState.style.color = buffering
      ? 'var(--peach)'
      : snapshot.locked
        ? 'var(--teal)'
        : 'var(--rose)';
  }

  public setCameraMode(mode: CameraMode): void {
    const cockpit = mode === 'cockpit';
    const label = cockpit ? t('ui.cockpit') : t('ui.chase');
    this.cameraButton.innerHTML = `${t('gameUI.viewLabel', { label })} <kbd>C</kbd>`;
    this.hudView.textContent = cockpit ? t('gameUI.cockpitView') : t('ui.chaseView');
    this.cameraSelect.value = mode;
    this.cockpitFrame.hidden = !cockpit;
    document.getElementById('app')?.classList.toggle('is-cockpit', cockpit);
  }

  public setVisualStimulation(reduced: boolean): void {
    this.effectsButton.textContent = reduced ? t('gameUI.effectsReduced') : t('ui.effectsStandard');
    this.effectsButton.setAttribute('aria-pressed', String(reduced));
    document.getElementById('app')?.classList.toggle('low-stim', reduced);
  }

  public setRecordingHintVisible(visible: boolean): void {
    this.recordHint.hidden = !visible;
  }

  public setWorldSettings(settings: WorldSettings): void {
    this.worldSeedInput.value = settings.seedText;
    this.worldModeSelect.value = settings.mode;
    const theme = document.querySelector<HTMLInputElement>('#world-theme')!;
    const passages = document.querySelector<HTMLInputElement>('#world-passages')!;
    theme.value = settings.theme ?? 'city';
    passages.checked = settings.generatedPassages === true;
    passages.disabled = theme.value !== 'city';
    this.worldLegacy.hidden = settings.generatorVersion === GENERATOR_VERSION;
    const legacy = WORLD_PRESET_OPTIONS.find(option => option.id === settings.preset);
    this.worldLegacyNote.textContent = legacy ? t('gameUI.legacyCity') + localizeDiagnostic(legacy.label) : t('gameUI.unifiedCityGenerator3');
  }

  public setModels(models: ModelListItem[], selectedId: string): void {
    const focusedModel = (document.activeElement as HTMLElement | null)?.dataset.modelId;
    this.currentModels = models;
    this.selectedModelId = selectedId;
    this.modelList.replaceChildren();
    for (const model of models) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'model-option';
      button.setAttribute('role', 'option');
      button.setAttribute('aria-selected', String(model.id === selectedId));
      button.dataset.modelId = model.id;
      const text = document.createElement('span');
      const name = document.createElement('span');
      name.className = 'model-option__name';
      name.textContent = model.name;
      const meta = document.createElement('span');
      meta.className = 'model-option__meta';
      meta.textContent = localizeDiagnostic(model.meta);
      text.append(name, meta);
      const tag = document.createElement('span');
      tag.className = 'model-option__tag';
      tag.textContent = model.tag === 'LOCAL GLB' ? t('ui.localGlb') : t('ui.builtIn');
      if (model.tag!=='LOCAL GLB') {
        const image=document.createElement('img');
        image.alt='';
        image.src='./previews/'+model.id+'.jpg';
        button.append(image);
      }
      button.append(text, tag);
      button.addEventListener('click', () => this.hooks.onSelectModel(model.id));
      this.modelList.append(button);
    }
    if (focusedModel) {
      const buttons = Array.from(this.modelList.querySelectorAll('button'));
      (buttons.find(button => button.dataset.modelId === focusedModel) ?? buttons[0])?.focus({ preventScroll: true });
    }
    const current = models.find((model) => model.id === this.selectedModelId);
    this.modelNote.textContent = current
      ? t('gameUI.currentAircraftNameMeta', { name: current.name, meta: localizeDiagnostic(current.meta) })
      : t('gameUI.chooseAnAircraftToFly');
    this.removeModelButton.disabled = current?.tag !== 'LOCAL GLB';
    this.rotateModelButton.disabled = current?.tag !== 'LOCAL GLB';
  }

  public setModelBusy(busy: boolean, note?: string): void {
    this.modelList.style.opacity = busy ? '0.45' : '1';
    this.modelList.style.pointerEvents = busy ? 'none' : '';
    if (note) this.modelNote.textContent = note;
  }

  public selectModel(id: string): void {
    if (!this.currentModels.some((model) => model.id === id)) return;
    this.setModels(this.currentModels, id);
  }

  public setMuted(muted: boolean): void {
    this.muteButton.textContent = muted ? t('gameUI.soundOff') : t('ui.soundOn');
    this.muteButton.setAttribute('aria-pressed', String(muted));
  }

  public showToast(message: string, error = false, duration = 3200): void {
    window.clearTimeout(this.toastTimer);
    this.toast.textContent = message;
    this.toast.classList.toggle('is-error', error);
    this.toast.hidden = false;
    this.toastTimer = window.setTimeout(() => {
      this.toast.hidden = true;
    }, duration);
  }

  public showFatal(message: string): void {
    this.loadingScreen.hidden = true;
    this.titleScreen.hidden = true;
    this.hud.hidden = true;
    this.failScreen.hidden = true;
    this.errorMessage.textContent = localizeDiagnostic(message);
    this.webglError.hidden = false;
  }
}
