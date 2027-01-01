import {readPatch} from './world/tidalPatch';
import {bindPatchPanel} from './ui/TidalPatchPanel';
import { PilotMap } from './ui/PilotMap';
import { FlywayAtlas } from './ui/FlywayAtlas';
import { Migration } from './game/migration';
import { TouchFlight } from './ui/TouchFlight';
import { ContinuumRun } from './game/continuumRun';
import { ContinuumLibrary } from './platform/continuumLibrary';
import { bindContinuum } from './ui/ContinuumPanel';
import { isContinuum } from './world/continuum';
import { HorizonRun } from './game/horizonRun';
import { TidalRun } from './game/tidalRun';
import { bindTidalTools, tidalGuide, tidalMessage } from './ui/tidalTools';
import { integrated, isCoast, isCosmos, cosmosName, isStreamTheme, isTidal, tidalName, tidalOpening } from './world/integration';
import { enterFork, skyFork, routedWorld, type Destination } from './game/skyRoutes';
import { t } from './i18n';
import { usesRigidStream } from './world/integration';
import {MigrationDeck,loadMigrationDeck} from './world/migrationDeck';
import {advancePackagedStream, dynamisEngine, geodesiaEngine, frontierEngine, rigidEngine, packagedMotion, inspectActiveMotion, continuityEngine, morphTrial, morphEngine } from './flight/packagedMotion';
import { importDistrict } from './world/hybrid/importDistrict';
import { districts, clearDistrict, hybridEnabled, saveDistrict, startingDistrict, type District } from './world/hybrid/districts';
import { surfaceFlowCue, surfaceSupported } from './game/surfaceFlowFeedback';
import { localizeDiagnostic } from './i18n/diagnostics';
import { bindPackPanel } from './ui/WorldPackPanel';
import { BufferingEvents } from './core/bufferingEvents';
import { freeGlide, glideChangedMotion, glideRange, needsGlideContact, stepGlide, toggleGlide, type GlideState } from './flight/surfaceGlide';
import { ActionRouter } from './ui/ActionRouter';
import { HudSettings } from './ui/HudSettings';
import { WorldCatalog } from './ui/WorldCatalog';
import { OverlayManager } from './ui/OverlayManager';
import { bindGameTutorial } from './ui/GameTutorial';
import { RadioPanel } from './ui/RadioPanel';
import { bindVoicePanel, showVoiceStatus } from './ui/VoicePanel';
import { MusicSession } from './audio/musicSession';
import { bindMusicPanel } from './ui/MusicPanel';
import { VoiceRadio } from './voice/VoiceRadio';
import { radioText } from './ai/radioDialogue';
import '@fontsource-variable/syne';
import '@fontsource-variable/ibm-plex-sans';
import './styles.css';
import './verisimilitude.css';
import './emergence.css';
import { version } from '../package.json';
import { normalizeRules, saveRules, type RuleConfig } from './game/ruleConfig';
import { RunSettingsPanel } from './ui/RunSettings';
import { DEFAULT_CONTROLS, loadControls, shapeInput } from './flight/controlSettings';
import { GamepadInputSource } from './flight/gamepad';
import { bindControlSettings } from './ui/ControlSettings';
import { flightWouldCollide, resolveShield } from './game/shield';
import { loadCameraAnchor, recommendCameraAnchor, type CameraAnchorSetting, type RecommendedAnchorPreset } from './model/cameraAnchors';
import { bindCameraAnchorSettings } from './ui/CameraAnchorSettings';
import { loadFlightSetup } from './game/flightSetup';
import { distance, type Vec3 } from './core/math';
import { CompanionTeam } from './companions/AgentController';
import { saveCompanions, type CompanionSettings } from './companions/settings';
import { bindCompanionSettings } from './ui/CompanionSettings';
import { updateCompanionHud } from './ui/CompanionHud';
import { SymbiosisRuntime } from './ai/SymbiosisRuntime';
import { bindModelSettings } from './ui/ModelSettings';
import { bindJourneyMemory } from './ui/JourneyMemorySettings';
import { JourneyMemory } from './ai/journeyMemory';
import type { Perception } from './ai/contracts';
import { SkyJourney } from './game/skyJourney';
import { planSkyPassage, stepSkyDive, translateWingForSky, type SkyPassage } from './game/skyFlight';
import { journeyWorld } from './world/journeyWorlds';
import { JourneyHud } from './ui/JourneyHud';
import { bindPlatformWindow, releaseFlightPointer } from './platform/desktopWindow';
import { bindDesktopSettings } from './ui/DesktopSettings';

import type { CameraMode, VisualStimulation } from './config/experience';
import { EXPERIENCE_CONFIG } from './config/experience';
import { FixedStepRunner } from './core/fixedStep';
import { FLIGHT, createFlightState, stepFlight, type FlightInput, type FlightState } from './flight/flightModel';
import { streamingForecast } from './flight/streamingForecast';
import {
  KeyboardInputSource,
  ScriptedInputSource,
  demoInput,
  type InputSource,
} from './flight/input';
import {
  COLLISION_RADIUS,
  createRunRules,
  updateRunRules,
  type FailureReason,
  type RunRulesState,
} from './game/runRules';
import type { Group } from 'three';
import { loadPreferences, savePreferences, type GamePreferences } from './game/preferences';
import { createProximityFeedback, updateProximityFeedback, type ProximityFeedbackState } from './game/proximityFeedback';
import { loadBest, scoreContextFor, submitBest } from './game/storage';
import { FlightAudio } from './audio/synth';
import { AircraftLibrary, BUILT_IN_AIRCRAFT_ID, isBuiltInAircraft } from './model/aircraftLibrary';
import { disposeObject3D } from './model/glb';
import { GameRenderer, WebGL2UnavailableError, type RenderStats } from './render/GameRenderer';
import { GameUI, type ModelListItem } from './ui/GameUI';
import type { WorldAdapterStats } from './world/chunkedWorldAdapter';
import {
  DEFAULT_REVISION_HISTORY_SIZE,
  ChunkRevisionHistory,
  type ChunkRevisionSnapshot,
} from './world/chunkRevisionHistory';
import { WorldStreamer, type StreamerStats, type StreamerUpdate } from './world/worldStreamer';
import type { WorldMode, WorldPresetId } from './world/worldConfig';
import { buildWorldShareUrl, DEFAULT_WORLD_SEED, DENSE_GENERATOR_VERSION, GENERATOR_VERSION, resolveWorldSettings, supportsSkyInversion, worldSettingsFromSearch } from './world/worldConfig';
import { queryFlightSurface as nearestSurface, type SurfaceQuery, type WorldStats } from './world/worldTypes';
import { ImportedWorldAdapter } from './world/imports/importedWorldAdapter';
import type { WorldManifest } from './world/imports/worldManifest';
import { WorldImporter } from './world/imports/worldImporter';
import { createWorldLibrary } from './platform/worldLibrary';
import { WorldImportPanel, type ImportedWorldSource } from './ui/WorldImportPanel';
import { PlayerFlightDiagnostic } from './ui/playerFlightDiagnostic';

type GameMode = 'title' | 'running' | 'paused' | 'failed';

// Local performance capture for instrumented QA runs. Normal play uses the original functions.
const profileFlight = new URLSearchParams(location.search).get('profile') === 'flight';
const cpuTimings = {
  fixedStep: { calls: 0, totalMs: 0, maxMs: 0 },
  surfaceQuery: { calls: 0, totalMs: 0, maxMs: 0 },
};
function timedFlightFunction<A extends unknown[], R>(key: keyof typeof cpuTimings, fn: (...args: A) => R) {
  if (!profileFlight) return fn;
  return (...args: A): R => {
    const start = performance.now();
    const result = fn(...args);
    const elapsed = performance.now() - start;
    const sample = cpuTimings[key];
    sample.calls++;
    sample.totalMs += elapsed;
    sample.maxMs = Math.max(sample.maxMs, elapsed);
    return result;
  };
}
const queryFlightSurface = timedFlightFunction('surfaceQuery', nearestSurface);

interface DebugSnapshot {
  cpuTimings: typeof cpuTimings | null;
  localWorld: { manifest: WorldManifest; spawn: Vec3; collisionVisible: boolean } | null;
  worldReleases: Array<{seed:number;bvhBefore:number;bvhAfter:number;dynamicBvhBefore:number;dynamicBvhAfter:number;rootChildrenAfter:number;disposedGeometryCount:number}>;
  dynamicStructures: ReturnType<WorldStreamer['getDynamicSnapshot']> | ReturnType<ImportedWorldAdapter['getDynamicSnapshot']>;
  continuum: ReturnType<ContinuumRun['snapshot']> | null;
  horizons: ReturnType<HorizonRun['snapshot']> | null;
  migration: ReturnType<Migration['snapshot']>;
  journey: ReturnType<SkyJourney['snapshot']> & ReturnType<JourneyHud['snapshot']>;
  cooperation: ReturnType<SymbiosisRuntime['snapshot']>;
  voice: ReturnType<VoiceRadio['snapshot']>;
  music: ReturnType<MusicSession['snapshot']>;
  attitude: FlightState['attitude'];
  control: FlightState['control'];
  companionSettings: CompanionSettings;
  companions: Array<{ id: number; callsign: string; position: { x: number; y: number; z: number };
    velocity: { x: number; y: number; z: number }; target: { x: number; y: number; z: number }; task: string;
    surfaceDistance: number | null; decisions: number; impacts: number; uncovered: boolean; deployed: boolean }>;
  companionEvents: CompanionTeam['events'];
  shieldImpacts: number;
  inputDevice: string;
  rules: RuleConfig;
  ready: boolean;
  mode: GameMode;
  runTime: number;
  best: number;
  speed: number;
  altitude: number;
  position: { x: number; y: number; z: number };
  velocity: Vec3;
  surfaceDistance: number | null;
  surfaceLocked: boolean;
  grace: number;
  failureReason: FailureReason;
  world: WorldStats;
  adapter: WorldAdapterStats | null;
  render: RenderStats;
  seed: number;
  debugInput: boolean;
  theme: Destination | import('./world/integration').Integrated;
  fork: ReturnType<typeof skyFork> | null;
  selectedAircraft: string;
  localModelCount: number;
  cameraMode: CameraMode;
  cameraBlend: number;
  cameraAnchor: Vec3 | null;
  cameraOrientation: ReturnType<GameRenderer['getCameraSnapshot']>['orientation'];
  cameraPosition: Vec3;
  fov: number;
  proximity: number;
  proximityZone: string;
  visualStimulation: VisualStimulation;
  recordingHintVisible: boolean;
  worldPreset: WorldPresetId;
  worldMode: WorldMode;
  generatorVersion: number;
  worldFingerprint: number;
  streaming: StreamerStats | null;
  buffering: boolean;
  bufferingEvents: ReturnType<BufferingEvents['snapshot']>;
  glide: GlideState;
  motion: ReturnType<typeof inspectActiveMotion>;
  surfaceGlideAssisted: boolean;
  renderOrigin: { x: number; y: number; z: number };
  revisionHistory: ChunkRevisionSnapshot | null;
  chunkStates: ReturnType<WorldStreamer['getChunkStates']>;
}

interface DebugStep {
  holdPosition?: boolean;
  // A replay supplies stock, already-shaped input. Requests use the player's action router.
  input?: FlightInput & {surface?: string; migrate?:boolean};
}

interface SkimmerDebugBridge {
  skipJourney():void;
  glideSurface(position: Vec3, range?: number): SurfaceQuery | null;
  surface(position: Vec3, range?: number, proximityOnly?: boolean): SurfaceQuery | null;
  aiPerception(): Perception | null;
  aiRequest(): Promise<boolean>;
  aiReplay(decision: unknown, perception: Perception): boolean;
  relay(id: number): DebugSnapshot;
  readonly version: string;
  toggleCamera(): CameraMode;
  setCameraMode(mode: CameraMode): CameraMode;
  snapshot(): DebugSnapshot;
  start(): Promise<void>;
  retry(): void;
  title(): void;
  pause(): boolean;
  resume(): boolean;
  setPose(
    position: { x: number; y: number; z: number },
    options?: { pitch?: number; yaw?: number; roll?: number; preserveCompanions?: boolean },
  ): Promise<DebugSnapshot>;
  advance(
    seconds: number,
    options?: DebugStep,
  ): Promise<DebugSnapshot>;
}

declare global {
  interface Window {
    __SKIMMER_SCRAPER__?: SkimmerDebugBridge;
  }
}

const params = new URLSearchParams(window.location.search);
const legacyMotion = params.get('motion') === 'legacy';
const initialSetup = loadFlightSetup(window.localStorage, false);
let selectedRules = initialSetup.rules;
let companionSettings = initialSetup.companions;
const companions = new CompanionTeam();
const journal = new JourneyMemory();
const symbiosis = new SymbiosisRuntime(companions, undefined, journal);
let controls = loadControls();
const gamepad = new GamepadInputSource();
let shieldGlow = 0;
let shieldImpacts = 0;
let shieldCooldown = 0;
const debugInputEnabled = params.has('debug');
const autoStart = params.get('autostart') === '1';
const baseWorldSettings = worldSettingsFromSearch(window.location.search);
let invalidPatch=false;
try{
  const patch=readPatch(location.hash,baseWorldSettings.theme,baseWorldSettings.seed);
  if(patch)baseWorldSettings.repair=patch;
}catch{invalidPatch=true}
const coasts = new ContinuumLibrary(baseWorldSettings.atlas,params.get('atlas'));
if(coasts.current)baseWorldSettings.atlas=coasts.current;
let worldSettings = journeyWorld(baseWorldSettings,0);
let revisionHistory = worldSettings.mode === 'ephemeral'
  ? new ChunkRevisionHistory(DEFAULT_REVISION_HISTORY_SIZE)
  : null;
const SURFACE_QUERY_RANGE = 90;
const builtInModel: ModelListItem = {
  id: BUILT_IN_AIRCRAFT_ID,
  name: 'KITE-07',
  meta: t('main.procedural8MBuiltIn'),
  tag: 'BUILT-IN',
};

let mode: GameMode = 'title';
let flightState: FlightState | null = null;
let runRules: RunRulesState = createRunRules(selectedRules);
let lastSurfaceHit: SurfaceQuery | null = null;
let activeWorld: WorldStreamer | ImportedWorldAdapter | null = null;
const journey = new SkyJourney();
let pendingWorldSwap: Promise<void> | null = null;
let outbound:Destination|undefined;
function currentSky():Destination{
  return activeWorld instanceof ImportedWorldAdapter && activeWorld.district ? activeWorld.district.entry.key : integrated(worldSettings.theme) ? 'city' : worldSettings.theme??'city';
}
const destinationName=(id:Destination)=>t(({'vertical-core':'metropolis.name','verdant-abyss':'verdant.name',city:'ui.sakuraMegacity','kinetic-city':'ui.kineticCity',worldforge:'ui.worldforge',dragonspine:'ui.dragonspine',
  'silk-expanse':'ui.silk','luminous-subterra':'ui.subterra','celestial-archipelago':'ui.celestial'} as const)[id]);
const migration=new Migration();
const pilotChart=()=>flightState && canCrossSky() && !journey.active ? {
  world:currentSky(),settings:worldSettings,position:flightState.position,yaw:flightState.attitude.yaw,
  revision:(x:number,z:number)=>revisionHistory?.peekRevision(x,z)??0
} : undefined;
const pilotMap=new PilotMap(pilotChart);
const atlas=new FlywayAtlas(destinationName,currentSky,pilotMap,()=>worldSettings.seed);
let skyPassage: SkyPassage | null = null;
let worldReleases:DebugSnapshot['worldReleases']=[];
const bufferEvents = new BufferingEvents();
let glide = freeGlide();
let feedbackGlide = glide;
function flightEngine(): string {
  if (activeWorld instanceof MigrationDeck) return rigidEngine;
  if (params.get('motion')==='kinematogenesis' && activeWorld instanceof ImportedWorldAdapter &&
      !activeWorld.district && activeWorld.motionCompatibility.engine!=='legacy' &&
      activeWorld.manifest.id==='af8e104b5bdc5ca998b012e511973b6a473268c9209a8f6ff22aa90114eaece9') return rigidEngine;
  if (activeWorld instanceof WorldStreamer && (integrated(activeWorld.settings.theme) ||
      (morphTrial && isStreamTheme(activeWorld.settings.theme))) &&
      !legacyMotion) {
    if (isContinuum(activeWorld.settings.theme)) return dynamisEngine;
    if (isCosmos(activeWorld.settings.theme)) return geodesiaEngine;
    if (isTidal(activeWorld.settings.theme)) return frontierEngine;
    return usesRigidStream(activeWorld.settings.theme) ? rigidEngine : morphEngine;
  }
  if (!(activeWorld instanceof ImportedWorldAdapter)) return 'legacy';
  if (activeWorld.district && (controls.profile !== DEFAULT_CONTROLS.profile ||
    controls.autoCoordinate !== DEFAULT_CONTROLS.autoCoordinate || controls.levelAssist !== DEFAULT_CONTROLS.levelAssist)) return 'legacy';
  return activeWorld.motionCompatibility.engine;
}
function discardSurfaceMotion() {
  glide = freeGlide();
  feedbackGlide = glide;
  if (activeWorld instanceof ImportedWorldAdapter && activeWorld.district) activeWorld.releaseTrajectory();
}
let packageCaptureRequested = false;
let usedGlide = false;
let nextDragonCheck = 0;
let dragonNearby = false;
function setBuffering(active: boolean) {
  if (bufferEvents.active !== active) bufferEvents.set(active, performance.now());
}
let worldTransition = 0;
let runGeneration = 0;
let streamPreparationCount = 0;
let neededCoverage: Pick<FlightState, 'position' | 'velocity'> | null = null;
let debugAdvancing = false;
let lastFrameTime = performance.now();
let muted = false;
let qualityName: 'balanced' | 'high' = 'balanced';
let best = loadBest(scoreContextFor(worldSettings, selectedRules, legacyMotion));
let preferences: GamePreferences = loadPreferences();
let proximityFeedback: ProximityFeedbackState = createProximityFeedback();
let renderer: GameRenderer | null = null;
let currentImportedAircraft: Group | null = null;
let cockpitPreview = false;
let motionPreview = false;
let pendingRadio: { message: string; useModel: boolean; until: number } | null = null;
let modelLoadVersion = 0;

const stepRunner = new FixedStepRunner(FLIGHT.fixedDt, 12);
const playerDiagnostic = new PlayerFlightDiagnostic();
let tidalRun:TidalRun|null=null;
let horizonRun:HorizonRun|null=null;
let continuumRun:ContinuumRun|null=null;
function rememberCoast(close=false){
  if(!continuumRun)return;
  try{coasts.save(continuumRun.export())}
  catch{ui.showToast(t('continuum.unsaved'),true)}
  if(close)continuumRun=null;
}

function recordImportedFlight(): void {
  if (!(activeWorld instanceof ImportedWorldAdapter) || !flightState || !playerDiagnostic.due(flightState.boosting)) return;
  playerDiagnostic.add({ time: runRules.elapsed, position: { ...flightState.position }, velocity: { ...flightState.velocity },
    speed: flightState.speed, phase: glide.phase, normal: glide.normal ? { ...glide.normal } : null,
    clearance: lastSurfaceHit?.distance ?? null, impacts: shieldImpacts, mode,
    motion: inspectActiveMotion(flightEngine(), glide, flightState.speed),
    companionImpacts: companions.agents.reduce((sum, agent) => sum + agent.impacts, 0),
    ...(runRules.failureReason && { failureReason: runRules.failureReason }),
    deployed: companions.agents.filter(a => a.deployed && !a.uncovered).length });
}
const visualScaleFor = (level: VisualStimulation): number => level === 'reduced'
  ? EXPERIENCE_CONFIG.visuals.reducedScale
  : EXPERIENCE_CONFIG.visuals.standardScale;

const delay = (milliseconds: number): Promise<void> => new Promise((resolve) => {
  setTimeout(resolve, milliseconds);
});

const syncWorldStreaming = (
  state: FlightState | Pick<FlightState, 'position' | 'velocity'>,
  includeCompanions = true,
): Omit<StreamerUpdate, 'stats'> | null => {
  if (!(activeWorld instanceof WorldStreamer)) return null;
  activeWorld.setCompanionPositions(includeCompanions
    ? companions.agents.filter(agent => agent.deployed).map(agent => agent.flight.position) : []);
  const forecast = 'attitude' in state ? () => streamingForecast(state, controls, state === flightState ? glide : undefined) : undefined;
  const update = activeWorld.updateCoverage(state.position, state.velocity, { forecast, inFlight: mode === 'running' });
  if (update.rebaseDelta) renderer?.shiftRenderOrigin(update.rebaseDelta);
  return update;
};

const toRenderFlightState = (state: FlightState): FlightState => {
  if (!activeWorld) return state;
  return {
    ...state,
    position: activeWorld.getLocalPosition(state.position),
  };
};

const waitForCollisionCoverage = async (
  position: { x: number; y: number; z: number },
  velocity: { x: number; y: number; z: number },
  timeoutMs = 30_000,
  shouldContinue: () => boolean = () => true,
  includeCompanions = true,
): Promise<boolean> => {
  if (!activeWorld) return false;
  const started = performance.now();
  streamPreparationCount += 1;
  try {
    while (shouldContinue() && performance.now() - started <= timeoutMs) {
      const update = syncWorldStreaming({ position, velocity }, includeCompanions);
      if (update?.coverageComplete || activeWorld instanceof ImportedWorldAdapter && activeWorld.isCollisionCovered(position)) {
        setBuffering(false);
        return true;
      }
      setBuffering(true);
      syncHud();
      await delay(8);
    }
    setBuffering(true);
    syncHud();
    return false;
  } finally {
    streamPreparationCount = Math.max(0, streamPreparationCount - 1);
  }
};
const audio = new FlightAudio();
const aircraftLibrary = new AircraftLibrary();
const worldImporter = new WorldImporter(new URLSearchParams(location.search).get('motion') === 'legacy');
const worldResources = createWorldLibrary();
const touch = new TouchFlight();
const keyboard = new KeyboardInputSource();
keyboard.setEnabled(false);
const scripted = new ScriptedInputSource(demoInput);
const inputSource: InputSource = debugInputEnabled ? scripted : keyboard;

const ui: GameUI = new GameUI({
  onMuteToggle: () => {
    muted = !muted;
    audio.setMuted(muted);
    if (muted) voiceRadio.update(voiceAvailable(), symbiosis.radio.current(), true);
    return muted;
  },
  onQualityChange: () => {
    qualityName = qualityName === 'balanced' ? 'high' : 'balanced';
    renderer?.setQuality(qualityName);
    return qualityName === 'balanced' ? t('main.balanced') : t('main.high');
  },
  onImportModel: (file) => {
    void importAircraft(file);
  },
  onSelectModel: (id) => {
    void selectAircraft(id);
  },
  onRemoveModel: () => {
    void removeSelectedAircraft();
  },
  onRotateModel: () => {
    void rotateSelectedAircraft();
  },
  onVisualStimulationToggle: () => toggleVisualStimulation(),
  onCameraSelect: (view) => applyCameraMode(view),
  onRecordingHintDismiss: () => dismissRecordingHint(),
  onWorldApply: (seedValue, worldMode, upgrade) => {
    if (upgrade || !worldPanel.useSeed(seedValue)) applyWorldSettings(seedValue, worldMode, upgrade);
  },
  onWorldRandom: () => createRandomSeed(),
  onWorldCopySeed: (seedValue) => { void copyWorldText(worldPanel.activeSeed ?? seedValue.trim(), t('main.seedCopied')); },
  onWorldReset: () => ({ seed: String(DEFAULT_WORLD_SEED), mode: 'stable' }),
});

ui.setBest(best);
ui.setModels([builtInModel], builtInModel.id);
ui.setCameraMode(preferences.cameraMode);
ui.setVisualStimulation(preferences.visualStimulation === 'reduced');
ui.setRecordingHintVisible(!preferences.recordingHintDismissed);
ui.setWorldSettings(worldSettings);
const worldTheme = document.querySelector<HTMLInputElement>('#world-theme')!;
const worldPassages = document.querySelector<HTMLInputElement>('#world-passages')!;
worldTheme.addEventListener('change', () => { worldPassages.disabled = worldTheme.value !== 'city'; });
document.querySelector<HTMLElement>('#legacy-dragon-notice')!.hidden =
  new URLSearchParams(window.location.search).get('theme') !== 'dragon';

const persistPreferences = (next: Partial<GamePreferences>): void => {
  preferences = { ...preferences, ...next };
  savePreferences(preferences);
};
const hudSettings = new HudSettings(preferences.hud, hud => persistPreferences({ hud }));

const applyCameraMode = (view: CameraMode): CameraMode => {
  persistPreferences({ cameraMode: view });
  if (!cockpitPreview) renderer?.setCameraMode(view, mode !== 'running');
  ui.setCameraMode(view);
  return view;
};

const toggleCameraMode = (): CameraMode => {
  return applyCameraMode(preferences.cameraMode === 'chase' ? 'cockpit' : 'chase');
};

const toggleVisualStimulation = (): boolean => {
  const next: VisualStimulation = preferences.visualStimulation === 'standard' ? 'reduced' : 'standard';
  persistPreferences({ visualStimulation: next });
  renderer?.setVisualStimulation(next);
  ui.setVisualStimulation(next === 'reduced');
  return next === 'reduced';
};

const dismissRecordingHint = (): void => {
  persistPreferences({ recordingHintDismissed: true });
};

const createRandomSeed = (): string => {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return String(values[0] || 1);
};

const copyWorldText = async (text: string, successMessage: string): Promise<void> => {
  try {
    await navigator.clipboard.writeText(text);
    ui.showToast(successMessage);
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.append(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    ui.showToast(copied ? successMessage : t('main.copyFailedSelectAndCopyTheSeed'), !copied);
  }
};

const applyWorldSettings = (
  seedValue: string,
  worldMode: WorldMode,
  upgrade = false,
  theme = worldTheme.value,
): void => {
  const passages = theme === 'city' && worldPassages.checked;
  const next = resolveWorldSettings({
    seed: seedValue, preset: baseWorldSettings.preset, mode: worldMode,
    generatorVersion: upgrade || passages || theme !== 'city' ? GENERATOR_VERSION : baseWorldSettings.generatorVersion,
  });
  if (theme === 'dragonspine' || theme === 'worldforge' || theme === 'kinetic-city' || isStreamTheme(theme)) next.theme = theme;
  if (theme === 'dragonspine' && (baseWorldSettings.theme !== theme || baseWorldSettings.dragonSpans)) {
    next.dragonSpans = true;
  }
  if (passages) next.generatedPassages = true;
  worldPanel.clearVisit();
  window.location.assign(buildWorldShareUrl(window.location.href, next));
};

const refreshModelOptions = (): void => {
  ui.setModels(aircraftLibrary.options(), aircraftLibrary.getSelectedId());
};

const recommendAnchor = (preset: RecommendedAnchorPreset): Vec3 => {
  const bounds = renderer?.getAircraftBounds();
  return bounds ? recommendCameraAnchor(bounds, preset) : { x: 0, y: 0.72, z: -2.35 };
};

const currentAnchor = (): CameraAnchorSetting => {
  const saved = loadCameraAnchor(aircraftLibrary.getSelectedId());
  if (saved?.preset === 'custom') return saved;
  const preset = saved?.preset ?? 'standard';
  return { preset, anchor: recommendAnchor(preset) };
};

const previewCockpit = (anchor: Vec3 | null): void => {
  if (!anchor && !cockpitPreview) return;
  const wasPreviewing = cockpitPreview;
  cockpitPreview = anchor !== null;
  document.getElementById('app')?.classList.toggle('is-cockpit-preview', cockpitPreview);
  renderer?.setCameraAnchor(anchor ?? currentAnchor().anchor);
  if (cockpitPreview !== wasPreviewing) renderer?.setCameraMode(cockpitPreview ? 'cockpit' : preferences.cameraMode, true);
};

const applyAircraft = (root: Group | null): void => {
  const previous = currentImportedAircraft;
  currentImportedAircraft = root;
  renderer?.setAircraftModel(root);
  packageCaptureRequested = false;
  discardSurfaceMotion();
  renderer?.setCameraAnchor(currentAnchor().anchor);
  if (previous) disposeObject3D(previous);
};

const selectAircraft = async (id: string): Promise<void> => {
  if (!renderer) return;
  const previousSelection = aircraftLibrary.getSelectedId();
  const version = ++modelLoadVersion;
  ui.setModelBusy(true, t('main.loadingLocalAircraft'));
  try {
    aircraftLibrary.select(id);
    const loaded = await aircraftLibrary.load(id);
    if (version !== modelLoadVersion) {
      if (loaded) disposeObject3D(loaded.root);
      return;
    }
    applyAircraft(loaded?.root ?? null);
    refreshModelOptions();
    const selected = aircraftLibrary.options().find((option) => option.id === id);
    ui.showToast(t('main.switchedAircraftName', { name: selected?.name ?? id }));
  } catch (error) {
    if (version === modelLoadVersion) {
      aircraftLibrary.select(previousSelection);
      refreshModelOptions();
      const message = localizeDiagnostic(error instanceof Error ? error.message : String(error));
      ui.showToast(t('main.aircraftLoadFailedMessage', { message }), true, 5200);
    }
  } finally {
    if (version === modelLoadVersion) ui.setModelBusy(false);
  }
};

const importAircraft = async (file: File): Promise<void> => {
  ui.setModelBusy(true, t('main.validatingAndSavingLocalGLB'));
  try {
    await aircraftLibrary.importFile(file);
    refreshModelOptions();
    await selectAircraft(aircraftLibrary.getSelectedId());
    ui.showToast(t('main.importedNameTheModelIsStoredOnly', { name: file.name }));
  } catch (error) {
    ui.setModelBusy(false);
    const message = localizeDiagnostic(error instanceof Error ? error.message : String(error));
    ui.showToast(t('main.importFailedMessage', { message }), true, 6000);
  }
};

const removeSelectedAircraft = async (): Promise<void> => {
  const id = aircraftLibrary.getSelectedId();
  if (isBuiltInAircraft(id)) return;
  try {
    await aircraftLibrary.remove(id);
    refreshModelOptions();
    await selectAircraft(BUILT_IN_AIRCRAFT_ID);
    ui.showToast(t('main.aircraftRemovedFromTheLocalHangar'));
  } catch (error) {
    const message = localizeDiagnostic(error instanceof Error ? error.message : String(error));
    ui.showToast(t('main.removalFailedMessage', { message }), true, 5200);
  }
};

const rotateSelectedAircraft = async (): Promise<void> => {
  const id = aircraftLibrary.getSelectedId();
  if (isBuiltInAircraft(id)) return;
  try {
    await aircraftLibrary.rotate(id);
    await selectAircraft(id);
    ui.showToast(t('main.aircraftRotated180'));
  } catch (error) {
    const message = localizeDiagnostic(error instanceof Error ? error.message : String(error));
    ui.showToast(t('main.rotationFailedMessage', { message }), true, 5200);
  }
};
const syncHud = (): void => {
  if (!flightState) return;
  ui.updateFlight({
    runTime: runRules.elapsed,
    best,
    speed: flightState.speed,
    altitude: flightState.position.y,
    boosting: flightState.boosting,
  });
  ui.updateSurface({
    graceSeconds: runRules.config.graceSeconds,
    freeFlight: runRules.config.mode === 'free',
    shieldContact: shieldGlow > 0,
    distance: lastSurfaceHit?.distance ?? null,
    grace: runRules.grace,
    locked: runRules.locked,
    proximity: proximityFeedback.intensity,
    zone: proximityFeedback.zone,
    buffering: bufferEvents.active,
  });
};

const runScoreContext = (rules: RuleConfig = runRules.config) => activeWorld instanceof ImportedWorldAdapter
  ? { surfaceGlide: usedGlide, ...scoreContextFor(activeWorld.settings, rules), worldAsset: `${activeWorld.manifest.id}-${activeWorld.getFingerprint()}` }
  : { surfaceGlide: usedGlide, ...scoreContextFor(baseWorldSettings, rules, legacyMotion), journey: journey.worldIndex > 0 };
const createStreamer = (settings:typeof worldSettings, history = revisionHistory):WorldStreamer => {
  return new WorldStreamer(settings,{renderRadius:2, legacyMotion,
    // A blocked departure may need two seconds of lookahead at 116 m/s.
    collisionRadius:integrated(settings.theme) || (morphTrial && isStreamTheme(settings.theme)) ? 2 : 1,maxLoadedChunks:41,
    previewRevision:history?(x,z)=>history.peekRevision(x,z):undefined,
    revisionProvider:history?(x,z)=>history.revisionFor(x,z):undefined,
    onChunkActivated:history?({chunkX,chunkZ,revision})=>history.markActive(chunkX,chunkZ,revision):undefined,
    onChunkRetired:history?({chunkX,chunkZ,revision})=>history.markRetired(chunkX,chunkZ,revision):undefined});
};
const releaseActiveWorld = (): void => {
  rememberCoast(true);
  districtLoad?.abort();
  renderer?.releaseWorld();
  packageCaptureRequested = false;
  discardSurfaceMotion();
  if (!activeWorld) return;
  const before = activeWorld.getAdapterStats().bvhCount;
  const dynamicBvhBefore = activeWorld.getDynamicSnapshot().length;
  activeWorld.dispose();
  const disposedGeometryCount = activeWorld instanceof WorldStreamer
    ? activeWorld.getStreamerStats().disposedGeometryCount : activeWorld.disposedGeometryCount;
  worldReleases.push({ seed: activeWorld.settings.seed, bvhBefore: before, bvhAfter: activeWorld.getAdapterStats().bvhCount,
    dynamicBvhBefore, dynamicBvhAfter: activeWorld.getDynamicSnapshot().length, rootChildrenAfter: activeWorld.root.children.length,
    disposedGeometryCount });
  if (worldReleases.length > 16) worldReleases.shift();
  activeWorld = null;
};

const loadJourneyWorld = async (index:number, token:number): Promise<boolean> => {
  if(index>0 && (outbound==='vertical-core'||outbound==='verdant-abyss')){
    const entry=districts.find(d=>d.key===outbound)!;
    outbound=undefined;
    const request=new AbortController();
    districtLoad=request;
    try{
      const url=new URL('worlds/'+entry.folder+'/manifest.json',document.baseURI);
      const world=await importDistrict(url,entry.hash,++districtEpoch,request.signal,
        loader=>renderer!.configureWorldTextures(loader),params.get('motion')==='legacy');
      if(token!==worldTransition || request.signal.aborted){world.dispose();return false;}
      districtLoad=undefined;
      releaseActiveWorld();
      activeWorld=world;worldSettings=world.settings;revisionHistory=null;
      showDistrict(entry);worldPanel.setActive(world);
      renderer?.setSkylineEnabled(skylineToggle.checked);
      renderer?.setWorld(world,index);
      return true;
    }catch{
      if(token!==worldTransition || request.signal.aborted)return false;
      outbound='city';
      ui.showToast(t('metropolis.failed'),true);
    }finally{if(districtLoad===request)districtLoad=undefined;}
  }
  const leavingDistrict = activeWorld instanceof ImportedWorldAdapter && !!activeWorld.district;
  releaseActiveWorld();
  if (leavingDistrict) { worldPanel.setActive(null); showDistrict(); }
  worldSettings=journeyWorld(baseWorldSettings,index);
  if(index>0 && outbound && outbound!=='verdant-abyss' && outbound!=='vertical-core')worldSettings=routedWorld(worldSettings,outbound);
  outbound=undefined;
  revisionHistory=worldSettings.mode==='ephemeral'?new ChunkRevisionHistory(DEFAULT_REVISION_HISTORY_SIZE):null;
  const next=createStreamer(worldSettings);activeWorld=next;
  const spawn = next.getDefaultSpawn();
  renderer?.setWorld(next, index);
  return await waitForCollisionCoverage(spawn.position,{x:0,y:0,z:-spawn.speed},30000,()=>token===worldTransition&&activeWorld===next,false);
};
const restoreJourneyStart = async (token:number):Promise<boolean> => {
  const replace=!(activeWorld instanceof ImportedWorldAdapter) && (journey.worldIndex>0||journey.active||worldSettings.seed!==baseWorldSettings.seed);
  journey.reset();journeyHud.reset();skyPassage = null;renderer?.setInversion(0);
  return !replace||await loadJourneyWorld(0,token);
};
const carryCameraAcross = (from: Vec3, to: Vec3): void => {
  renderer?.shiftRenderOrigin({ x: from.x - to.x, y: from.y - to.y, z: from.z - to.z }, true);
};

const beginSkySwap = (): void => {
  if (!flightState) return;
  const entry = flightState;
  const previousLocal = toRenderFlightState(entry).position;
  const wings = companions.agents.filter(agent => agent.deployed).map(agent => [agent.id, agent.flight] as const);
  const token = ++worldTransition;
  const index = journey.worldIndex + 1;
  const job = (async () => {
    const ready = await loadJourneyWorld(index, token);
    if (token !== worldTransition) return;
    if (!ready || !activeWorld) throw new Error('Unable to prepare new sky');
    let passage = planSkyPassage(entry, activeWorld.getDefaultSpawn(), activeWorld,
      activeWorld instanceof ImportedWorldAdapter || isStreamTheme(worldSettings.theme));
    if (!passage && (worldSettings.theme || activeWorld instanceof ImportedWorldAdapter)) {
      // Very steep seeds can leave no verified descent in the requested canyon.
      // Fall back to the seeded city, never place the aircraft inside bedrock.
      outbound='city';
      if (!await loadJourneyWorld(index,token)||token!==worldTransition)return;
      passage=planSkyPassage(entry,activeWorld.getDefaultSpawn(),activeWorld);
    }
    if (!passage) throw new Error('No safe entry and exit corridor');
    skyPassage = passage;
    flightState = { ...entry, position: passage.start };
    carryCameraAcross(previousLocal, toRenderFlightState(flightState).position);
    const transferred = new Map(wings.map(([id, flight]) => [id, translateWingForSky(flight, passage)] as const));
    companions.reset(flightState, activeWorld, transferred);
    journey.worldReady();
    worldCatalog.visit((activeWorld instanceof ImportedWorldAdapter?'district:':'builtin:')+currentSky());
    audio.sweep(1650,128,1.2,.14);
    if (passage.adjustedHeading) ui.showToast(t('main.headingAdjustedToClearTheExitObstacle'), false, 2400);
    best = loadBest(runScoreContext());
    ui.setBest(best);
    lastSurfaceHit = queryFlightSurface(activeWorld, flightState.position, SURFACE_QUERY_RANGE);
    setBuffering(false);
    neededCoverage = null;
    stepRunner.reset();
    lastFrameTime = performance.now();
  })();
  pendingWorldSwap = job;
  void job.catch(() => {
    if (token === worldTransition) {
      mode = 'title';
      ui.showFatal(t('main.couldNotPrepareTheNewWorldReload'));
    }
  }).finally(() => { if (pendingWorldSwap === job) pendingWorldSwap = null; });
};

function enterFlightJournal() {
  if (!activeWorld) return;
  symbiosis.enterWorld({
    realm: activeWorld instanceof ImportedWorldAdapter || integrated(activeWorld.settings.theme) ? 'imported' : activeWorld.settings.theme ?? 'city',
    seed: activeWorld.settings.seed, fingerprint: activeWorld.getFingerprint(),
  });
}

const simulateJourneyStep = (dt: number): boolean => {
  if (!flightState || !activeWorld || journey.phase === 'WORLD_SWAP') return false;
  const previousPhase = journey.phase;
  const event = journey.step(dt);
  if (event === 'swap') {
    journeyHud.update(journey, true);
    beginSkySwap();
    return true;
  }
  activeWorld.stepMotion(dt);
  if (previousPhase === 'DIVE' && skyPassage) {
    const next = stepSkyDive(flightState, skyPassage, journey.phase === 'DIVE' ? journey.progress : 1, dt);
    if (distance(next.position, flightState.position) > 4) {
      // Skipping the dive can move the ship past the remaining path in one step.
      carryCameraAcross(toRenderFlightState(flightState).position, toRenderFlightState(next).position);
    }
    flightState = next;
  } else {
    const { position, velocity } = flightState;
    const coast = {
      ...flightState,
      position: { x: position.x + velocity.x * dt, y: position.y + velocity.y * dt, z: position.z + velocity.z * dt },
      elapsed: flightState.elapsed + dt,
    };
    // A surface departure can face a wall. Hold at the last clear point
    // while the veil closes instead of coasting through solid geometry.
    if (previousPhase==='RECOVERY' || (activeWorld.isCollisionCovered(coast.position)
        && !flightWouldCollide(flightState,coast,activeWorld))) flightState=coast;
  }
  companions.step(flightState, activeWorld, dt);
  lastSurfaceHit = queryFlightSurface(activeWorld, flightState.position, SURFACE_QUERY_RANGE);
  if (event === 'completed') {
    skyPassage = null;
    journeyHud.completed(journey.crossings, journey.time);
    enterFlightJournal();
    ui.showToast(destinationName(currentSky()),false,2150);
    symbiosis.flightReport(3, 'crossing', 'notice');
    proximityFeedback = createProximityFeedback();
  }
  return true;
};

const simulateFixedStep = timedFlightFunction('fixedStep', (dt: number, holdPosition: boolean = false, replay?: FlightInput): boolean => {
  if (mode !== 'running' || !flightState || !activeWorld) return false;
  if(journey.active)return simulateJourneyStep(dt);
  if (!activeWorld.isCollisionCovered(flightState.position)) {
    neededCoverage = flightState;
    syncWorldStreaming(flightState);
    setBuffering(true);
    return false;
  }

  const saved=activeWorld instanceof MigrationDeck?activeWorld.tape.command:undefined;
  if(saved){replay=saved.input;packageCaptureRequested=saved.requested;}
  const stagedKeyboard = !!(tidalRun || horizonRun) && !replay && inputSource === keyboard;
  const keys = replay ?? (stagedKeyboard ? keyboard.peek() : inputSource.sample(flightState.elapsed));
  const keyboardActive = keys.boost || Math.abs(keys.pitch) + Math.abs(keys.roll) + Math.abs(keys.yaw) > 0;
  const pad=touch.sample();
  const touching=pad.boost||pad.pitch||pad.roll||pad.yaw;
  const manual = debugInputEnabled || replay ? keys : keyboardActive ? shapeInput(keys,controls)
    : touching ? shapeInput(pad,controls,true) : gamepad.sample(controls);
  const guide=horizonRun?.following && !holdPosition && glide.phase==='FLIGHT'
    ? horizonRun.guide.propose(flightState,manual,controls) : undefined;
  const input=guide?.input??manual;
  const engine = flightEngine();
  if (document.documentElement.dataset.motionEngine !== engine) document.documentElement.dataset.motionEngine = engine;
  const context = { world: activeWorld, worldUp: activeWorld.root.up, bodyRadius: COLLISION_RADIUS, input, settings: guide?.settings??controls, flow: activeWorld instanceof WorldStreamer };
  let free, candidate;
  let sweptImpact = false;
  if(activeWorld instanceof MigrationDeck){
    free=stepFlight(flightState,input,dt,controls);
    const result=activeWorld.fly(flightState,free,packageCaptureRequested);
    if(!result){
      activeWorld.stepMotion(dt);
      ui.showToast('Migration Deck · End of safe flight / 安全航段结束',true);
      void returnToTitle();
      return false;
    }
    document.documentElement.dataset.pilotDecision=result.decision;
    candidate=result;
  } else if ((engine === dynamisEngine || engine === geodesiaEngine || engine === frontierEngine || engine === morphEngine || engine === rigidEngine) && activeWorld instanceof WorldStreamer) {
    const step = advancePackagedStream(engine, flightState, glide, input, context, holdPosition);
    if (step.status !== 'ready') {
      neededCoverage = flightState;
      syncWorldStreaming(flightState);
      setBuffering(true);
      return false;
    }
    // The conservative enclosing ball can touch a near miss. Refine with the
    // exact swept sphere before reporting a Challenge collision.
    if (!step.clear && 'sweepSphere' in activeWorld.adapter) {
      sweptImpact = !!activeWorld.adapter.sweepSphere(flightState.position,
        holdPosition ? flightState.position : step.candidate.flight.position, COLLISION_RADIUS);
    }
    ({free, candidate} = step);
  } else if (engine !== 'legacy') {
    ({ free, candidate } = packagedMotion(engine).advanceMotion(flightState, glide, input, context, dt, holdPosition));
  } else {
    free = stepFlight(flightState, input, dt, controls);
    const hit = !holdPosition && !glide.trajectory && needsGlideContact(glide)
      ? activeWorld.queryGlide(flightState.position, glideRange) : null;
    candidate = stepGlide(glide, flightState, free, hit, dt, holdPosition ? undefined : context);
  }
  let nextState = candidate.flight;
  if (holdPosition && !(activeWorld instanceof MigrationDeck)) {
    nextState = {
      ...nextState,
      position: { ...flightState.position },
      velocity: { x: 0, y: 0, z: 0 },
    };
  }
  if (!activeWorld.isCollisionCovered(nextState.position) ||
      (activeWorld instanceof ImportedWorldAdapter && activeWorld.district && !activeWorld.retainMotion(candidate.state))) {
    if (activeWorld instanceof ImportedWorldAdapter && activeWorld.district) discardSurfaceMotion();
    neededCoverage = nextState;
    syncWorldStreaming(nextState);
    setBuffering(true);
    return false;
  }

  if (stagedKeyboard) keyboard.accept();
  setBuffering(false);
  neededCoverage = null;
  // Holding an already tangent path can require zero correction on a flat face.
  const captured = candidate.state.phase === 'ATTACHING' || candidate.state.phase === 'GLIDING';
  if (!holdPosition && !usedGlide && (captured || glideChangedMotion(free, candidate.flight))) {
    usedGlide = true;
    best = loadBest(runScoreContext());
    ui.setBest(best);
  }
  activeWorld.stepMotion(dt);
  shieldCooldown = Math.max(0, shieldCooldown - dt);
  shieldGlow = Math.max(0, shieldGlow - dt * 3);
  const attemptedPosition=nextState.position;
  let struck=false;
  if (runRules.config.shield) {
    const contact = resolveShield(flightState, nextState, activeWorld);
    nextState = contact.flight;
    if (contact.impact) {
      struck=true;
      candidate.state = freeGlide();
      shieldGlow = 1;
      if (shieldCooldown === 0) {
        shieldImpacts++; gamepad.impact(); shieldCooldown = 0.2;
        symbiosis.flightReport(2, 'obstacle', 'risk');
      }
    }
  }
  const collisionDistance = !runRules.config.shield
    && (glide.phase !== 'FLIGHT' || activeWorld instanceof ImportedWorldAdapter || worldSettings.generatorVersion >= DENSE_GENERATOR_VERSION)
    ? sweptImpact || flightWouldCollide(flightState, nextState, activeWorld) ? COLLISION_RADIUS : null : undefined;
  if ((glide.phase === 'ARMED' || glide.phase === 'REDIRECT') &&
      (candidate.state.phase === 'ATTACHING' || candidate.state.phase === 'GLIDING')) {
    symbiosis.flightReport(1, 'glide', 'notice');
  }
  if ((engine === 'jielliuq/0.5.0' || engine === continuityEngine || engine === morphEngine ||
      ((engine === rigidEngine || engine === frontierEngine || engine === geodesiaEngine || engine === dynamisEngine) && activeWorld instanceof WorldStreamer)) && shieldGlow === 0) {
    const cue = surfaceFlowCue(feedbackGlide, candidate.state);
    if (cue) {
      audio.surface(cue);
      gamepad.surface(cue, preferences.visualStimulation === 'reduced' || reducedMotion.matches);
    }
  }
  glide = candidate.state;
  if (activeWorld instanceof ImportedWorldAdapter && activeWorld.district &&
    (glide.phase === 'FLIGHT' || glide.phase === 'ARMED')) activeWorld.releaseTrajectory();
  feedbackGlide = glide;
  const from=flightState.position;
  const previousY=from.y;
  flightState = nextState;
  if(activeWorld instanceof MigrationDeck){
    const check=activeWorld.tape.commit(input,packageCaptureRequested,flightState,glide,shieldImpacts);
    document.documentElement.dataset.deckFlight=check;
    if(check==='mismatch'){
      ui.showToast('Replay diverged / 回放不一致',true);
      void returnToTitle();
      return false;
    }
    if(check==='verified')ui.showToast('Verified · Take control / 回放一致 · 已交还控制');
  }
  if (horizonRun) {
    const gate=horizonRun.step(from,flightState.position,struck||collisionDistance===COLLISION_RADIUS,guide?.cap);
    if(gate){
      document.documentElement.dataset.horizonGates=String(gate.passed);
      if(gate.crossed===gate.total)ui.showToast(t('horizons.finish',{
        score:gate.passed,total:gate.total,streak:gate.bestStreak,
      }),false,4000);
      else if(gate.through)audio.sweep(555,830,.19,.045);
    }
  }
  if (tidalRun) {
    const impact=struck||collisionDistance===COLLISION_RADIUS;
    const event=tidalRun.step(flightState.position,impact,flightState.attitude,
      impact?{target:attemptedPosition,envelope:struck?'shield':'hull'}:undefined);
    if(event){
      const text=tidalMessage(event);
      if(text)ui.showToast(text,false,1250);
    }
  }
  const previousSurface = lastSurfaceHit;
  lastSurfaceHit = queryFlightSurface(activeWorld, flightState.position, SURFACE_QUERY_RANGE);
  runRules = updateRunRules(runRules, { distance: lastSurfaceHit?.distance ?? null, collisionDistance }, dt);
  if (continuumRun && horizonRun && activeWorld instanceof WorldStreamer) {
    continuumRun.observe(from,flightState,manual,lastSurfaceHit?.distance??null,struck||collisionDistance===COLLISION_RADIUS,
      horizonRun.snapshot().passed,!!guide,surfaceSupported(glide),coastPanel.level,coastPanel.pilot,activeWorld);
  }
  if (runRules.status === 'running') {
    if (activeWorld instanceof WorldStreamer && worldSettings.theme === 'dragonspine' && flightState.elapsed >= nextDragonCheck) {
      nextDragonCheck = flightState.elapsed + 1;
      const dragon = activeWorld.getDynamicSnapshot().find(actor => actor.id === 'crownback');
      const nearby = Boolean(dragon && distance(dragon.position, flightState.position) < 570);
      if (nearby && !dragonNearby) symbiosis.flightReport(3, 'dragon', 'notice');
      dragonNearby = nearby;
    }
    companions.step(flightState, activeWorld, dt);
    runRules = symbiosis.step(flightState, runRules, activeWorld, worldSettings.seed, dt);
    if (lastSurfaceHit?.surfaceId.endsWith(':garden') && lastSurfaceHit.distance < 70
      && (previousSurface?.surfaceId !== lastSurfaceHit.surfaceId || previousSurface.distance >= 70)) {
      symbiosis.flightReport(3, 'island', 'notice');
    }
  }
  const fork=canCrossSky()?skyFork(activeWorld.getDefaultSpawn().position,activeWorld.settings,activeWorld instanceof ImportedWorldAdapter?activeWorld.district?.entry.key:undefined):undefined;
  const passage=fork && runRules.config.mode==='free' && !holdPosition
    ? migration.step(currentSky(),worldSettings.seed,from,flightState,lastSurfaceHit,struck) : undefined;
  if(passage?.gathered)audio.sweep(440,660,.45,.058);
  if(passage?.discovery){
    atlas.remember(passage.discovery);
    audio.sweep(660,passage.discovery.branch==='climb'?1320:990,.54,.08);
  }
  const route=passage?.destination??(fork&&enterFork(from,flightState.position,fork));
  if (fork && journey.observe(previousY,flightState,runRules,dt,!!route,
      activeWorld instanceof ImportedWorldAdapter || supportsSkyInversion(activeWorld.settings))){
    migration.reset();
    outbound=route;
    audio.sweep(90,1950,journey.fast?.62:1.6,.18);
    pendingRadio=null;
    voiceRadio.reset();
    packageCaptureRequested = false;
    discardSurfaceMotion();
    symbiosis.invalidate();companions.clearTargets();
    for(const agent of companions.agents)companions.setTarget(agent.id,flightState.position,'REGROUP',12);
  }
  proximityFeedback = updateProximityFeedback(
    proximityFeedback,
    lastSurfaceHit?.distance ?? null,
    dt,
    visualScaleFor(preferences.visualStimulation),
  );
  recordImportedFlight();
  return runRules.status === 'running';
});

const finishRun = (): void => {
  if (!flightState || runRules.status !== 'failed' || mode === 'failed') return;
  mode = 'failed';
  rememberCoast();
  releaseFlightPointer();
  packageCaptureRequested = false;
  discardSurfaceMotion();
  voiceRadio.reset();
  symbiosis.suspend();
  keyboard.setEnabled(false);
  touch.reset();
  stepRunner.reset();
  audio.fail();
  const score = submitBest(runRules.elapsed, runScoreContext());
  best = score.best;
  ui.setBest(best);

  const graceFailure = runRules.failureReason === 'grace-expired';
  ui.showFailure({
    title: graceFailure ? t('main.lostTheSkyline') : t('ui.hitTheSkyline'),
    reason: graceFailure
      ? t('main.youSpentGraceSecondsSecondsAwayFromAll', { graceSeconds: runRules.config.graceSeconds })
      : t('main.youHitABuildingOrTerrainFly'),
    runTime: runRules.elapsed,
    best,
    isNewBest: score.isNewBest,
  });
};

const resetFlightState = (): void => {
  if (!renderer || !activeWorld) return;
  motionPreview = false;
  pendingRadio = null;
  rememberCoast(true);
  tidalRun=null;
  horizonRun=null;
  delete document.documentElement.dataset.horizonGates;
  activeWorld.resetMotion();
  if(activeWorld instanceof MigrationDeck){
    activeWorld.tape.reset([version,controls,selectedRules,companionSettings.count]);
    document.documentElement.dataset.deckFlight='ready';
  }else delete document.documentElement.dataset.deckFlight;
  packageCaptureRequested = false;
  discardSurfaceMotion();
  usedGlide = false;
  nextDragonCheck = 0;
  dragonNearby = false;
  outbound=undefined;
  migration.reset();
  if(activeWorld instanceof WorldStreamer)worldCatalog.visit('builtin:'+(worldSettings.theme??'city'));
  const spawn = activeWorld.getDefaultSpawn();
  flightState = createFlightState({
    position: { ...spawn.position },
    yaw: spawn.yaw,
    pitch: spawn.pitch,
    speed: spawn.speed,
  });
  runRules = createRunRules({ ...selectedRules, assisted: companionSettings.count > 0 });
  companions.configure(companionSettings); companions.reset(flightState, activeWorld);
  symbiosis.reset();
  journey.reset();journeyHud.reset();renderer.setInversion(0);skyPassage = null;
  best=loadBest(runScoreContext());ui.setBest(best);
  shieldGlow = 0; shieldImpacts = 0; shieldCooldown = 0;
  renderer.setCameraAnchor(currentAnchor().anchor);
  proximityFeedback = createProximityFeedback();
  setBuffering(false);
  syncWorldStreaming(flightState);
  neededCoverage = null;
  lastSurfaceHit = activeWorld.isCollisionCovered(flightState.position)
    ? queryFlightSurface(activeWorld, flightState.position, SURFACE_QUERY_RANGE)
    : null;
  stepRunner.reset();
};

const startRun = async (): Promise<void> => {
  if (!renderer || !activeWorld) return;
  if (!muted && !document.hidden) music.activate(musicWorld());
  voiceRadio.reset();
  runGeneration++;
  const transition = ++worldTransition;
  actionRouter.clear();
  mode = 'title';
  releaseFlightPointer();
  symbiosis.suspend();
  keyboard.setEnabled(false);
  touch.reset();
  stepRunner.reset();
  audio.stop();
  ui.showLoading(activeWorld instanceof ImportedWorldAdapter ? t('main.preparingLocalWorld') : t('main.preparingSpawnChunks'));
  if(!await restoreJourneyStart(transition)||transition!==worldTransition)return;

  const spawn = activeWorld.getDefaultSpawn();
  const covered = await waitForCollisionCoverage(
    spawn.position,
    { x: 0, y: 0, z: -spawn.speed },
    30_000,
    () => transition === worldTransition,
  );
  if (transition !== worldTransition) return;
  if (!covered || !renderer || !activeWorld) {
    ui.showFatal(t('main.couldNotPrepareCollisionGeometryNearSpawn'));
    return;
  }

  resetFlightState();
  if (!flightState) return;
  syncWorldStreaming(flightState);
  lastSurfaceHit = queryFlightSurface(activeWorld, flightState.position, SURFACE_QUERY_RANGE);
  lastFrameTime = performance.now();
  mode = 'running';
  playerDiagnostic.reset();
  if(activeWorld instanceof WorldStreamer&&isTidal(activeWorld.settings.theme)&&flightEngine()===frontierEngine)
    tidalRun=new TidalRun(tidalName(activeWorld.settings.theme),activeWorld.settings.seed,frontierEngine,flightState.position,tidalOpening(activeWorld.settings.theme),activeWorld.settings.repair);
  if(activeWorld instanceof WorldStreamer&&isCoast(activeWorld.settings.theme)&&!legacyMotion){
    const map=activeWorld.settings.atlas;
    const free=runRules.config.mode==='free';
    horizonRun=new HorizonRun(cosmosName(activeWorld.settings.theme),activeWorld.settings.seed,
      free&&(!map||map.rules.designSpeed>=FLIGHT.minSpeed),map);
    if(map)continuumRun=new ContinuumRun(map,free,coasts.current);
    document.documentElement.dataset.horizonGates='0';
  }
  keyboard.setTapCapture(!!(tidalRun||horizonRun));
  recordImportedFlight();
  enterFlightJournal();
  symbiosis.flightReport(1, 'launch', 'notice');
  keyboard.setEnabled(!debugInputEnabled);
  audio.start();
  audio.setMuted(muted);
  ui.finishLoading();
  ui.showFlight();
  if(horizonRun)ui.showToast(t(!horizonRun.optionalAssist?'horizons.challenge':
    continuumRun&&coastPanel.level?'continuum.guide':'horizons.guide'),false,3600);
  if(tidalRun)ui.showToast(tidalGuide,false,3500);
  if(activeWorld instanceof MigrationDeck)ui.showToast('K Save · L Replay / K 存档 · L 回放');
  syncHud();
  renderer.snapCamera(toRenderFlightState(flightState));
  if (document.hidden || !document.hasFocus()) actionRouter.route('menu');
};

// Local checkpoint for the opt-in region only. A fresh run recomputes every
// saved motion step, including the game's own collision and shield queries.
window.addEventListener('keydown',async e=>{
  if(!(activeWorld instanceof MigrationDeck)||mode!=='running'||e.repeat||e.defaultPrevented||
     e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||debugAdvancing||
     (e.target instanceof Element&&e.target.closest('input,select,textarea,[contenteditable]'))||
     !['KeyK','KeyL'].includes(e.code))return;
  e.preventDefault();
  const deck=activeWorld;
  try{
    if(e.code==='KeyK'){
      deck.tape.save(localStorage);
      ui.showToast('Saved · L to replay / 已保存 · L 回放');
      return;
    }
    const record=deck.tape.read(localStorage);
    await startRun();
    if(activeWorld!==deck||mode!=='running')return;
    deck.tape.play(record);
    document.documentElement.dataset.deckFlight='playing';
    ui.showToast('Replaying / 正在回放');
  }catch{ui.showToast('Checkpoint unavailable / 存档不可用',true);}
});

const debugPause = (): boolean => {
  if (mode !== 'running') return mode === 'paused';
  mode = 'paused';
  music.update(musicWorld(), false, false, 0);
  releaseFlightPointer();
  voiceRadio.suspend();
  pendingRadio = null;
  symbiosis.suspend();
  keyboard.setEnabled(false);
  touch.reset();
  stepRunner.reset();
  audio.pause();
  return true;
};

const debugResume = (): boolean => {
  if (mode !== 'paused' || !flightState) return mode === 'running';
  mode = 'running';
  stepRunner.reset();
  lastFrameTime = performance.now();
  keyboard.setEnabled(!debugInputEnabled);
  audio.resume();
  if (!muted && !document.hidden) music.activate(musicWorld());
  return true;
};

bindTidalTools({active:()=>tidalRun,renderer:()=>renderer,
  preview:frame=>{
    if(!(activeWorld instanceof WorldStreamer))return null;
    if(frame&&!activeWorld.isCollisionCovered(frame.position))return null;
    activeWorld.previewTidalFrame(frame?.tick??null);
    return frame?{...frame,position:activeWorld.getLocalPosition(frame.position)}:null;
  },
  running:()=>mode==='running',pause:debugPause,resume:debugResume});

const returnToTitle = async (): Promise<void> => {
  rememberCoast(true);
  tidalRun=null;
  horizonRun=null;
  delete document.documentElement.dataset.horizonGates;
  runGeneration++;
  const transition = ++worldTransition;
  actionRouter.clear();
  mode = 'title';
  releaseFlightPointer();
  voiceRadio.reset();
  symbiosis.suspend();
  keyboard.setEnabled(false);
  touch.reset();
  stepRunner.reset();
  audio.stop();

  if(renderer)ui.showLoading(t('main.returningToSpawn'));
  if(renderer&&activeWorld&&(!await restoreJourneyStart(transition)||transition!==worldTransition))return;

  if (!renderer || !activeWorld) {
    ui.showTitle();
    ui.setBest(best);
    return;
  }

  ui.showLoading(t('main.returningToSpawn'));
  const spawn = activeWorld.getDefaultSpawn();
  const covered = await waitForCollisionCoverage(
    spawn.position,
    { x: 0, y: 0, z: -spawn.speed },
    30_000,
    () => transition === worldTransition,
  );
  if (transition !== worldTransition) return;
  if (!covered) {
    ui.showFatal(t('main.couldNotRestoreCityChunksNearSpawn'));
    return;
  }

  resetFlightState();
  if (flightState) {
    syncWorldStreaming(flightState);
    renderer.snapCamera(toRenderFlightState(flightState));
  }
  ui.finishLoading();
  ui.showTitle();
  ui.setBest(best);
};

const debugSnapshot = (): DebugSnapshot => {
  if (!renderer || !flightState) {
    throw new Error('Game is not ready.');
  }
  const camera = renderer.getCameraSnapshot();
  return {
    localWorld: activeWorld instanceof ImportedWorldAdapter ? {
      manifest: activeWorld.manifest, spawn: activeWorld.getDefaultSpawn().position, collisionVisible: activeWorld.isCollisionVisible(),
    } : null,
    cpuTimings: profileFlight ? { fixedStep: { ...cpuTimings.fixedStep }, surfaceQuery: { ...cpuTimings.surfaceQuery } } : null,
    dynamicStructures: activeWorld?.getDynamicSnapshot() ?? [],
    worldReleases:worldReleases.map(item=>({...item})),
    continuum:continuumRun?.snapshot()??null,
    horizons:horizonRun?.snapshot()??null,
    migration:migration.snapshot(),
    journey: {...journey.snapshot(),...journeyHud.snapshot()},
    cooperation: symbiosis.snapshot(),
    voice: voiceRadio.snapshot(),
    music: music.snapshot(),
    ready: true,
    attitude: { ...flightState.attitude },
    control: { ...flightState.control },
    rules: { ...runRules.config },
    companionSettings: { ...companionSettings },
    companions: companions.agents.map(agent => ({ id: agent.id, callsign: agent.callsign,
      position: { ...agent.flight.position }, velocity: { ...agent.flight.velocity }, target: { ...agent.target },
      task: agent.task, surfaceDistance: agent.surfaceDistance, decisions: agent.decisions, impacts: agent.impacts, uncovered: agent.uncovered, deployed: agent.deployed })),
    companionEvents: companions.events.slice(-32).map(event => ({ ...event })),
    shieldImpacts,
    inputDevice: gamepad.device,
    mode,
    runTime: runRules.elapsed,
    best,
    speed: flightState.speed,
    altitude: flightState.position.y,
    position: { ...flightState.position },
    velocity: { ...flightState.velocity },
    surfaceDistance: lastSurfaceHit?.distance ?? null,
    surfaceLocked: runRules.locked,
    grace: runRules.grace,
    failureReason: runRules.failureReason,
    world: renderer.getWorldStats(),
    adapter: activeWorld?.getAdapterStats() ?? null,
    streaming: activeWorld instanceof WorldStreamer ? activeWorld.getStreamerStats() : null,
    buffering: bufferEvents.active,
    bufferingEvents: bufferEvents.snapshot(performance.now()),
    glide: { ...glide }, motion: inspectActiveMotion(
      flightEngine(),
      glide, flightState?.speed ?? 0), surfaceGlideAssisted: usedGlide,
    renderOrigin: activeWorld?.getRenderOrigin() ?? { x: 0, y: 0, z: 0 },
    render: renderer.getStats(),
    seed:worldSettings.seed,
    debugInput: debugInputEnabled,
    theme: integrated(worldSettings.theme) ? worldSettings.theme : currentSky(),
    fork: activeWorld && canCrossSky() ? skyFork(activeWorld.getDefaultSpawn().position,activeWorld.settings,activeWorld instanceof ImportedWorldAdapter?activeWorld.district?.entry.key:undefined) : null,
    selectedAircraft: aircraftLibrary.getSelectedId(),
    localModelCount: aircraftLibrary.options().filter(option => !isBuiltInAircraft(option.id)).length,
    cameraMode: camera.mode,
    cameraBlend: camera.blend,
    cameraAnchor: camera.anchor,
    cameraOrientation: camera.orientation,
    cameraPosition: camera.position,
    fov: camera.fov,
    proximity: proximityFeedback.intensity,
    proximityZone: proximityFeedback.zone,
    visualStimulation: preferences.visualStimulation,
    recordingHintVisible: !preferences.recordingHintDismissed,
    ...(worldSettings.repair&&{repair:structuredClone(worldSettings.repair)}),
    worldPreset: worldSettings.preset,
    worldMode: worldSettings.mode,
    generatorVersion: worldSettings.generatorVersion,
    worldFingerprint: renderer.getWorldFingerprint(),
    revisionHistory: revisionHistory?.snapshot() ?? null,
    chunkStates: activeWorld instanceof WorldStreamer ? activeWorld.getChunkStates() : [],
  };
};

const debugAdvance = async (
  seconds: number,
  options: DebugStep = {},
): Promise<DebugSnapshot> => {
  if (!flightState || mode !== 'running' || !activeWorld) return debugSnapshot();
  if (debugAdvancing) return debugSnapshot();
  debugAdvancing = true;
  const generation=runGeneration;
  try {
    const targetSteps = Math.min(7200, Math.max(0, Math.floor(seconds / FLIGHT.fixedDt)));
    const command = debugInputEnabled && targetSteps > 0 ? options.input : undefined;
    let replay: FlightInput | undefined;
    if (command) {
      const { pitch, yaw, roll, boost, surface } = command;
      if (![pitch,yaw,roll].every(v => Number.isFinite(v) && Math.abs(v) <= 1) || typeof boost !== 'boolean')
        throw new Error('Invalid scripted flight input');
      replay = { pitch, yaw, roll, boost };
      if(command.migrate && !actionRouter.route('migrate'))throw Error('No migration route available');
      if (surface === 'capture' || surface === 'release') {
        const engaged=flightEngine()==='legacy'?needsGlideContact(glide):packageCaptureRequested;
        if ((surface === 'capture') === engaged || !actionRouter.route('glide'))
          throw new Error('Rejected scripted surface request');
      }
    }
    let simulatedSteps = 0;
    while (simulatedSteps < targetSteps && mode === 'running' && generation===runGeneration) {
      if(pendingWorldSwap){await pendingWorldSwap;await delay(0);continue;}
      if (simulatedSteps % 120 === 0) {
        const covered = await waitForCollisionCoverage(flightState.position, flightState.velocity);
        if (!covered || mode !== 'running') break;
        await delay(0);
      }
      if (!simulateFixedStep(FLIGHT.fixedDt, options.holdPosition === true, replay)) {
        if (mode !== 'running' || runRules.status === 'failed') break;
        const target = neededCoverage ?? flightState;
        const covered = await waitForCollisionCoverage(target.position, target.velocity);
        if (!covered || mode !== 'running') break;
        await delay(0);
        continue;
      }
      simulatedSteps += 1;
    }
    if (flightState) {
      syncWorldStreaming(flightState);
      if (!journey.active) renderer?.snapCamera(toRenderFlightState(flightState));
    }
    syncHud();
    if (runRules.status === 'failed') finishRun();
    lastFrameTime = performance.now();
    return debugSnapshot();
  } finally {
    debugAdvancing = false;
    stepRunner.reset(); lastFrameTime = performance.now();
  }
};

const debugSetPose = async (
  position: { x: number; y: number; z: number },
  options: { pitch?: number; yaw?: number; roll?: number; preserveCompanions?: boolean } = {},
): Promise<DebugSnapshot> => {
  if (!flightState || !activeWorld) return debugSnapshot();
  migration.reset();
  const covered = await waitForCollisionCoverage(position, flightState.velocity);
  if (!options.preserveCompanions) companions.relocate({ x: position.x - flightState.position.x, y: position.y - flightState.position.y, z: position.z - flightState.position.z });
  flightState = {
    ...flightState,
    position: { x: position.x, y: position.y, z: position.z },
    attitude: {
      ...flightState.attitude,
      pitch: options.pitch ?? flightState.attitude.pitch,
      yaw: options.yaw ?? flightState.attitude.yaw,
      roll: options.roll ?? flightState.attitude.roll,
    },
  };
  setBuffering(!covered);
  syncWorldStreaming(flightState);
  lastSurfaceHit = covered
    ? queryFlightSurface(activeWorld, flightState.position, SURFACE_QUERY_RANGE)
    : null;
  proximityFeedback = updateProximityFeedback(proximityFeedback, lastSurfaceHit?.distance ?? null, 1, visualScaleFor(preferences.visualStimulation));
  renderer?.snapCamera(toRenderFlightState(flightState));
  syncHud();
  return debugSnapshot();
};

const bindFlightOptions = (): void => {
  new RunSettingsPanel(selectedRules, (next) => {
    if (mode !== 'title' && mode !== 'failed') return;
    selectedRules = normalizeRules({ ...next, assisted: companionSettings.count > 0 });
    saveRules(selectedRules);
    best = loadBest(runScoreContext(selectedRules));
    ui.setBest(best);
  }, () => mode === 'title' || mode === 'failed');
  bindControlSettings(next => {
    const previous = flightEngine();
    if(activeWorld instanceof MigrationDeck&&(mode==='running'||mode==='paused')&&
      JSON.stringify(controls)!==JSON.stringify(next)){
      activeWorld.tape.invalidate();
      ui.showToast('Restart to record with new controls / 操控已改变，请重开后录制',true);
    }
    controls = next;
    if (flightEngine() !== previous) { packageCaptureRequested = false; discardSurfaceMotion(); }
  });
  bindCameraAnchorSettings({
    aircraft: () => aircraftLibrary.getSelectedId(),
    current: currentAnchor,
    recommend: recommendAnchor,
    preview: previewCockpit,
    apply: () => renderer?.setCameraAnchor(currentAnchor().anchor),
  });
  bindCompanionSettings(companionSettings, () => mode === 'title' || mode === 'failed', next => {
    companionSettings = next;
    companions.configure(next);
    if (mode === 'title' || mode === 'failed') {
      selectedRules = normalizeRules({ ...selectedRules, assisted: next.count > 0 });
      saveRules(selectedRules);
      best = loadBest(runScoreContext(selectedRules));
      ui.setBest(best);
    }
  });
};
const updateModelStatus = bindModelSettings(symbiosis, error => ui.showToast(error, true));
bindJourneyMemory(journal);
const journeyHud = new JourneyHud();
const transitionSpeed = document.querySelector<HTMLSelectElement>('#transition-speed')!;
try { journey.fast = localStorage.getItem('skimmer-scraper.transition-speed') === 'fast'; } catch { /* optional preference */ }
transitionSpeed.value = journey.fast ? 'fast' : 'full';
transitionSpeed.addEventListener('change', () => {
  journey.fast = transitionSpeed.value === 'fast';
  try { localStorage.setItem('skimmer-scraper.transition-speed', transitionSpeed.value); } catch { /* session setting still applies */ }
});
const tutorialPanel = document.getElementById('help-panel')!;
bindGameTutorial(tutorialPanel);
const overlays = new OverlayManager({
  menu: document.getElementById('pause-panel')!,
  rules: document.getElementById('rules-panel')!,
  world: document.getElementById('world-panel')!,
  advanced: document.getElementById('advanced-panel')!,
  library: document.getElementById('library-panel')!,
  help: tutorialPanel,
  radio: document.getElementById('radio-panel')!,
});
const radioAvailable = () => companionSettings.count > 0 && !journey.active;
const voiceAvailable = () => mode === 'running' && ui.canInteract && radioAvailable() && !document.hidden;
const actionRouter = new ActionRouter(overlays, {
  mode: () => mode,
  available: () => ui.canInteract,
  pause: debugPause,
  resume: debugResume,
  start: () => { void startRun(); },
  title: () => { void returnToTitle(); },
  camera: toggleCameraMode,
  hud: key => hudSettings.toggle(key),
  migrate: () => {
    if(!horizonRun)return !journey.active && migration.request();
    if(!horizonRun.optionalAssist||!flightState)return false;
    const active=horizonRun.following;
    if(glide.phase!=='FLIGHT'||(!horizonRun.toggle(flightState)&&!active))
      ui.showToast(t('horizons.join'),false,1800);
    return true;
  },
  glide: () => {
    if (journey.active) return false;
    if(horizonRun)horizonRun.following=false;
    const engine = flightEngine();
    if (engine !== 'legacy') {
      packageCaptureRequested = !packageCaptureRequested;
      glide = packagedMotion(engine).requestSurface(glide, packageCaptureRequested ? 'capture' : 'release');
    } else glide = toggleGlide(glide);
    return true;
  },
  radioAvailable,
  voice: (action, source) => {
    if (action === 'start') return voiceRadio.begin(source);
    if (action === 'stop') return voiceRadio.release(source);
    return voiceRadio.cancel(action === 'cancel-all', action === 'cancel-all' ? undefined : source);
  },
});

const queueRadioDialogue = (raw: string, useModel = true): boolean => {
  if ((mode !== 'running' && mode !== 'paused') || !radioAvailable() || pendingRadio || symbiosis.client.containsCredential(raw)) return false;
  const message = radioText(raw);
  if (!message) return false;
  pendingRadio = { message, useModel, until: performance.now() + 6_000 };
  if (mode === 'paused') {
    actionRouter.clear();
    debugResume();
  }
  return true;
};
const voiceRadio = new VoiceRadio(symbiosis.client, { available: voiceAvailable, send: queueRadioDialogue, status: showVoiceStatus });
const musicWorld = () => activeWorld instanceof ImportedWorldAdapter ? 'local' : worldSettings.theme === 'worldforge' ? 'forge' : worldSettings.theme === 'dragonspine' ? 'dragonspine' : 'city';
const music = new MusicSession();
const updateMusicPanel = bindMusicPanel(music);
const updateVoicePanel = bindVoicePanel(voiceRadio, action => actionRouter.route(action, false, 'touch'),
  language => { symbiosis.radioLanguage = language; });
const radioPanel = new RadioPanel(symbiosis.radio, queueRadioDialogue, () => voiceRadio.silence());

const activateWorld = (world: ImportedWorldAdapter | WorldStreamer, history: ChunkRevisionHistory | null, source?: ImportedWorldSource): void => {
  if (!renderer) throw new Error(t('main.gameIsStillLoading'));
  ++runGeneration;
  ++worldTransition;
  actionRouter.clear();
  mode = 'title';
  releaseFlightPointer();
  voiceRadio.reset();
  keyboard.setEnabled(false);
  touch.reset();
  stepRunner.reset();
  audio.stop();
  symbiosis.invalidate();
  releaseActiveWorld();
  activeWorld = world;
  worldSettings = world.settings;
  revisionHistory = history;
  const district = world instanceof ImportedWorldAdapter ? world.district : undefined;
  showDistrict(district?.entry);
  if (district) renderer.setSkylineEnabled(skylineToggle.checked);
  renderer.setWorld(world, 0);
  resetFlightState();
  ui.setWorldSettings(baseWorldSettings);
  worldPanel.setActive(world instanceof ImportedWorldAdapter ? world : null, source);
  if (district) document.getElementById('local-world-name')!.textContent = t(district.entry.name);
  else { try { clearDistrict(localStorage); } catch {} }
  worldCatalog.visit(district ? 'district:' + district.entry.key : world instanceof ImportedWorldAdapter ? 'local:' + world.manifest.id : 'builtin:' + (world.settings.theme ?? 'city'), world instanceof ImportedWorldAdapter ? world.manifest.name : '', Boolean(source?.saved));
  ui.finishLoading();
  ui.showTitle();
};

const inspectWorldPack = bindPackPanel();
const worldPanel = new WorldImportPanel(worldResources, {
  recording: playerDiagnostic,
  read: file => worldImporter.read(file),
  open: (data, name, options, variant) => worldImporter.load(data, name, options, loader => {
    if (!renderer) throw new Error(t('main.webgl2SceneIsStillLoading'));
    renderer.configureWorldTextures(loader);
  }, variant),
  apply: (world, source) => activateWorld(world, null, source),
  notice: (message, warning) => ui.showToast(message, warning),
  collision: visible => { if (activeWorld instanceof ImportedWorldAdapter) activeWorld.setCollisionVisible(visible); },
  motion: running => { if (activeWorld instanceof ImportedWorldAdapter) activeWorld.setMotionRunning(running); },
  preview: enabled => { motionPreview = enabled && mode === 'title' && !(activeWorld instanceof MigrationDeck); },
  previewState: () => ({ available: mode === 'title' && !(activeWorld instanceof MigrationDeck), enabled: motionPreview }),
});
const districtOptions = document.querySelector<HTMLElement>('#metropolis-options')!;
const skylineToggle = document.querySelector<HTMLInputElement>('#metropolis-skyline')!;
let districtLoad: AbortController | undefined;
let districtEpoch = 0;
function showDistrict(entry?: District) {
  districtOptions.hidden = !entry;
  document.getElementById('title-screen')!.dataset.district = entry?.key ?? '';
  if (entry) {
    try { skylineToggle.checked = hybridEnabled(entry, params, localStorage); }
    catch { skylineToggle.checked = params.get('visual') !== 'mesh'; }
  }
}
async function openDistrict(entry: District) {
  if (!renderer) throw Error('Renderer unavailable');
  districtLoad?.abort();
  const request = districtLoad = new AbortController();
  const url = new URL('worlds/' + entry.folder + '/manifest.json', document.baseURI);
  try {
    const world = await importDistrict(url, entry.hash, ++districtEpoch, request.signal,
      loader => renderer!.configureWorldTextures(loader), params.get('motion') === 'legacy');
    if (request.signal.aborted || request !== districtLoad) { world.dispose(); return; }
    districtLoad = undefined;
    activateWorld(world, null);
  } finally {
    if (districtLoad === request) districtLoad = undefined;
  }
}
function rememberDistrict(explicit: boolean) {
  if (!(activeWorld instanceof ImportedWorldAdapter) || !activeWorld.district) return;
  try {
    saveDistrict(localStorage, activeWorld.manifest.id, skylineToggle.checked, explicit);
    if (explicit) ui.showToast(t('metropolis.saved'));
  } catch { ui.showToast(t('worldImportPanel.sessionOnly'), true); }
}
skylineToggle.addEventListener('change', () => {
  renderer?.setSkylineEnabled(skylineToggle.checked);
  rememberDistrict(false);
});
document.getElementById('metropolis-save')!.addEventListener('click', () => rememberDistrict(true));
bindPatchPanel(baseWorldSettings.repair,message=>ui.showToast(message,true),()=>worldPanel.clearVisit());
if(invalidPatch)ui.showToast(t('continuum.badPatch'),true);
const coastPanel=bindContinuum(coasts,{
  current:()=>activeWorld?.settings.atlas ? continuumRun?.export()??coasts.current : undefined,
  open:(theme,seed=baseWorldSettings.seed,slot)=>{
    if(!isContinuum(theme))return;
    rememberCoast(true);
    worldPanel.clearVisit();
    try{clearDistrict(localStorage)}catch{}
    const target=new URL(buildWorldShareUrl(location.href,{...baseWorldSettings,seedText:String(seed),theme,
      generatorVersion:GENERATOR_VERSION,mode:'stable'}));
    if(slot)target.searchParams.set('atlas',slot);
    window.location.assign(target.href);
  },
  notify:message=>ui.showToast(message,true),
});
const worldCatalog = new WorldCatalog(worldResources, (id,current)=>worldPanel.flySaved(id,current),
  inspectWorldPack,openDistrict,async (theme,current)=>{
    if(activeWorld instanceof ImportedWorldAdapter && theme===(baseWorldSettings.theme??'city')){
      const settings=journeyWorld(baseWorldSettings,0);
      const revisions=settings.mode==='ephemeral'?new ChunkRevisionHistory(DEFAULT_REVISION_HISTORY_SIZE):null;
      const next=createStreamer(settings,revisions);
      try{
        await next.prime();
        if(!current())return;
        activateWorld(next,revisions);
        if(params.has('district')||params.has('catalog'))window.history.replaceState(null,'',buildWorldShareUrl(location.href,settings));
      }finally{
        if(activeWorld!==(next as WorldStreamer|ImportedWorldAdapter))next.dispose();
      }
      return;
    }
    try {clearDistrict(localStorage);localStorage.removeItem('skimmer-scraper.active-pack');}catch{}
    applyWorldSettings(baseWorldSettings.seedText,baseWorldSettings.mode,true,theme);
  },()=>districtLoad?.abort(),message=>ui.showToast(message,true));
document.getElementById('library-panel')!.addEventListener('skimmer:open', refreshModelOptions);
keyboard.onAction(actionRouter.route);

function canCrossSky() {
  return activeWorld instanceof WorldStreamer ? !integrated(activeWorld.settings.theme)
    : !!activeWorld?.district;
}
const courseCue=document.createElement('div');
courseCue.className='course-cue';
courseCue.hidden=true;
document.getElementById('app')!.appendChild(courseCue);
const channelButton=document.createElement('button');
channelButton.type='button';
channelButton.id='channel-guide';
channelButton.dataset.action='migrate';
channelButton.addEventListener('click',()=>channelButton.blur());
channelButton.hidden=true;
document.getElementById('app')!.append(channelButton);
function updateCourseCue(){
  const view=mode==='running'&&!journey.active?migration.snapshot():undefined;
  let label='';
  if(mode==='running' && flightState && activeWorld && !journey.active){
    const {position:p,velocity:v}=flightState;
    if(canCrossSky()){
      const fork=skyFork(activeWorld.getDefaultSpawn().position,activeWorld.settings,activeWorld instanceof ImportedWorldAdapter?activeWorld.district?.entry.key:undefined);
      const dz=p.z-fork.z;
      const near=Math.abs(p.x-fork.x)<fork.rx+dz*.32 && Math.abs(p.y-fork.y)<fork.ry+dz*.28;
      if(v.z < -10 && dz>0 && dz<510 && near)
        label='‹ '+destinationName(fork.destinations[0])+'   ·   '+destinationName(fork.destinations[1])+' ›';
      else if(v.z < -10 && dz>140 && dz<430 && p.y>fork.y-225 && p.y<fork.y-80 && Math.abs(p.x-fork.x)<145)
        label='↑  '+t('immersion.depart');
    }
    if(!label&&!view?.flock&&needsGlideContact(glide)){
      const turn=glide.turnRate??0;
      label=(glide.phase==='ARMED'?'◌  ':turn>.12?'‹  ':turn<-.12?'›  ':'◆  ')+t('immersion.assist');
    }
  }
  const channel=mode==='running'&&horizonRun?.optionalAssist;
  if(channelButton.hidden===!!channel)channelButton.hidden=!channel;
  if(horizonRun && mode==='running'){
    const {passed,total,crossed,following,speedCap}=horizonRun.snapshot();
    if(crossed<total)label='◇ '+passed+' / '+total+(label?'   ·   '+label:'');
    const focus=continuumRun?.direction().focus;
    if(focus&&coastPanel.level&&!label)label=t(`continuum.${focus.scene}`);
    if(channel){
      const cue=following?t('horizons.following')+(speedCap?'  '+Math.round(speedCap)+' m/s':''):t('horizons.follow');
      if(channelButton.textContent!==cue)channelButton.textContent=cue;
      if(channelButton.getAttribute('aria-pressed')!==String(following))
        channelButton.setAttribute('aria-pressed',String(following));
    }
  }
  pilotMap.update(!!view);
  atlas.update(view,gamepad.device.startsWith('Gamepad'));
  if(label!==courseCue.textContent)courseCue.textContent=label;
  if(courseCue.hidden===Boolean(label))courseCue.hidden=!label;
}
const inputDeviceLabel = document.querySelector('#input-device')!;
let displayedDevice = '';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const frame = (now: number): void => {
  if (mode !== 'running') {touch.reset();symbiosis.suspend();}
  else if (!debugAdvancing && !bufferEvents.active && !journey.active) {
    if (!pendingRadio) void symbiosis.request();
    else if (symbiosis.canSendDialogue()) {
      const { message, useModel } = pendingRadio;
      pendingRadio = null;
      void symbiosis.sendDialogue(message, useModel);
    } else if (now > pendingRadio.until) {
      pendingRadio = null;
      ui.showToast(t('main.wingmateRadioUnavailable'), true);
    }
  }
  const voiceInFlight = voiceAvailable();
  voiceRadio.update(voiceInFlight, symbiosis.radio.current(), muted || symbiosis.radio.muted);
  radioPanel.update(voiceInFlight, voiceRadio.subtitle);
  audio.setDucked(voiceInFlight && voiceRadio.ducking);
  music.update(musicWorld(),
    mode === 'running' && !document.hidden && !muted, voiceRadio.ducking, now-lastFrameTime);
  updateMusicPanel();
  updateVoicePanel(voiceInFlight);
  updateModelStatus();
  updateCourseCue();
  journeyHud.update(journey, mode === 'running' && canCrossSky());
  const reducedRotation=preferences.visualStimulation==='reduced'||reducedMotion.matches;
  renderer?.setVisualStimulation(reducedRotation ? 'reduced' : 'standard');
  const inversion=journey.phase==='INVERSION'?Math.PI*journey.progress:journey.phase==='WORLD_SWAP'?Math.PI:journey.phase==='DIVE'?Math.PI*(1-journey.progress):0;
  renderer?.setInversion(reducedRotation?0:inversion);
  const menuInput = ui.canInteract && (mode === 'title' || mode === 'failed' || Boolean(overlays.current));
  if (!document.hidden && document.hasFocus()) {
    gamepad.poll(controls, action => actionRouter.route(action, false, 'gamepad'), menuInput, now);
  }
  if (gamepad.device !== displayedDevice) {
    displayedDevice = gamepad.device;
    inputDeviceLabel.textContent = displayedDevice === 'Keyboard' ? t('ui.keyboard')
      : t('ui.gamepad', { mapping: displayedDevice.replace(/^Gamepad · /, '') });
  }
  const delta = Math.min(0.1, Math.max(0, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  // Hold the last frame under the loading screen. Rendering the old scene
  // while workers refill the spawn ring can stall their main-thread uploads.
  const loadingSpawn = mode === 'title' && streamPreparationCount > 0 && !ui.canInteract;
  if (journey.phase === 'WORLD_SWAP' || loadingSpawn) {
    requestAnimationFrame(frame);
    return;
  }

  if (renderer && flightState && activeWorld) {
    renderer.setCompanions(mode === 'title' ? [] : companions.agents, activeWorld.getRenderOrigin());
    renderer.setRelay(symbiosis.relayFlash,symbiosis.time,activeWorld.getRenderOrigin());
    updateCompanionHud(companions.agents, symbiosis.planner);
    const preparingWorld = streamPreparationCount > 0;
    if (!preparingWorld && (mode !== 'running' || debugAdvancing)) syncWorldStreaming(flightState);
    if (mode === 'running') {
      if (debugAdvancing) {
        stepRunner.reset();
      } else if (preparingWorld || (activeWorld instanceof WorldStreamer && !activeWorld.isCollisionCovered(flightState.position))) {
        if (!preparingWorld) syncWorldStreaming(flightState);
        setBuffering(true);
        stepRunner.reset();
      } else {
        setBuffering(false);
        stepRunner.advance(delta, simulateFixedStep);
        if (flightState && !pendingWorldSwap && !neededCoverage) syncWorldStreaming(flightState);
      }
      syncHud();
      if (runRules.status === 'failed') finishRun();
      const gliding = glide.phase === 'GLIDING' || glide.phase === 'ATTACHING' || glide.phase === 'TRANSFER' || glide.phase === 'REDIRECT';
      const motion = inspectActiveMotion(flightEngine(),
        glide, flightState.speed);
      const flow = motion.engine==='legacy' && gliding && glide.normal
        ? {normal:glide.normal,turnRateRadps:glide.turnRate??0}
        : (motion.engine === 'jielliuq/0.5.0' || motion.engine === continuityEngine || motion.engine === morphEngine ||
          ((motion.engine === rigidEngine || motion.engine === frontierEngine || motion.engine === geodesiaEngine || motion.engine === dynamisEngine) && activeWorld instanceof WorldStreamer)) && surfaceSupported(glide) && glide.normal
        ? { normal: glide.normal, turnRateRadps: motion.turnRateRadps } : undefined;
      audio.update(flightState.speed, flightState.boosting, proximityFeedback.intensity, gliding,
        flow && (motion.engine === 'jielliuq/0.5.0' || motion.engine === continuityEngine || motion.engine === morphEngine ||
          ((motion.engine === rigidEngine || motion.engine === frontierEngine || motion.engine === geodesiaEngine || motion.engine === dynamisEngine) && activeWorld instanceof WorldStreamer)) ? motion.normalAccelerationMps2 / 230 : undefined);
      renderer.directCoast(continuumRun?.direction());
      if (!pendingWorldSwap) renderer.migration(toRenderFlightState(flightState),migration.snapshot());
      if (!pendingWorldSwap) renderer.crossing(toRenderFlightState(flightState),journey,now);
      if (!pendingWorldSwap) renderer.renderFlight(
        toRenderFlightState(flightState),
        delta,
        now,
        proximityFeedback.intensity,
        gliding,
        flow,
      );
      renderer.setShieldImpact(shieldGlow);
    } else if (mode === 'title' && !cockpitPreview) {
      if (motionPreview && activeWorld instanceof ImportedWorldAdapter) activeWorld.stepMotion(delta);
      renderer.renderTitle(now);
      worldCatalog.captureTitleFrame();
    } else {
      renderer.renderFlight(toRenderFlightState(flightState), 0, now);
    }
  } else if (renderer && mode === 'title') {
    renderer.renderTitle(now);
  }

  requestAnimationFrame(frame);
};

const boot = async (): Promise<void> => {
  ui.setLoadingCopy(t('ui.buildingTheSkyDistrict'));
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing game canvas.');
  bindPlatformWindow(canvas, () => mode === 'running', () => actionRouter.route('menu'), notice => {
    ui.showToast(t(`platform.${notice}`), true);
  });
  bindDesktopSettings(message => ui.showToast(message));

  const streamer = createStreamer(worldSettings);
  activeWorld = streamer;
  ui.setLoadingCopy(t('main.preparingSpawnCollisionGeometry'));
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  const spawn = streamer.getDefaultSpawn();
  const covered = await waitForCollisionCoverage(
    spawn.position,
    { x: 0, y: 0, z: -spawn.speed },
  );
  if (!covered) throw new Error('Timed out while preparing the spawn collision ring.');

  ui.setLoadingCopy(t('main.compilingTheFlightScene'));
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  renderer = new GameRenderer(canvas, streamer);
  renderer.setCameraMode(preferences.cameraMode, true);
  renderer.setVisualStimulation(preferences.visualStimulation);
  ui.setLoadingCopy(t('main.loadingTheLocalHangar'));
  let hasLocalAircraft = false;
  try {
    const options = await aircraftLibrary.initialize();
    hasLocalAircraft = options.some(option => !isBuiltInAircraft(option.id));
    ui.setModels(options, aircraftLibrary.getSelectedId());
    const selected = aircraftLibrary.getSelectedId();
    const loaded = await aircraftLibrary.load(selected);
    applyAircraft(loaded?.root ?? null);
  } catch (error) {
    aircraftLibrary.select(BUILT_IN_AIRCRAFT_ID);
    ui.setModels([builtInModel], BUILT_IN_AIRCRAFT_ID);
    const message = localizeDiagnostic(error instanceof Error ? error.message : String(error));
    setTimeout(() => ui.showToast(t('main.localHangarUnavailableUsingABuiltIn', { message }), true, 6200), 0);
  }
  const setup = !initialSetup.returning && hasLocalAircraft
    ? loadFlightSetup(window.localStorage, true)
    : initialSetup;
  selectedRules = setup.rules;
  companionSettings = setup.companions;
  if (!setup.returning) {
    saveRules(selectedRules);
    saveCompanions(companionSettings);
  }
  let entry: District | undefined;
  try { entry = startingDistrict(params, localStorage); } catch {}
  if(params.get('motion')==='kinematogenesis' && params.get('region')==='migration')entry=undefined;
  if (entry) {
    ui.setLoadingCopy(t('district.loading', {world: t(entry.name)}));
    try { await openDistrict(entry); } catch { ui.showToast(t('metropolis.failed'), true); }
  } else if(params.get('motion')==='kinematogenesis' && params.get('region')==='migration'){
    try {activateWorld(await loadMigrationDeck(),null);}
    catch(error){console.warn('Migration Deck unavailable',error);ui.showToast('World unavailable / 场景不可用',true);}
  } else await worldPanel.restoreVisit();
  if (activeWorld instanceof WorldStreamer) worldCatalog.visit('builtin:' + (worldSettings.theme ?? 'city'));
  best = loadBest(runScoreContext(selectedRules));
  ui.setBest(best);
  bindFlightOptions();
  resetFlightState();
  if (flightState) syncWorldStreaming(flightState);
  ui.finishLoading();
  ui.showTitle();
  renderer.renderTitle(performance.now());
  worldCatalog.captureTitleFrame();
  if (worldPanel.catalogRequested) actionRouter.route('advanced');
  requestAnimationFrame(frame);

  window.__SKIMMER_SCRAPER__ = {
    skipJourney:()=>journey.skip(),
    glideSurface: (position, range = 15) => activeWorld?.queryGlide(position, range) ?? null,
    surface: (position, range = 90, proximityOnly = false) => activeWorld
      ? proximityOnly ? queryFlightSurface(activeWorld, position, range) : activeWorld.queryNearest(position, range) : null,
    aiPerception: () => symbiosis.perception(),
    aiRequest: () => symbiosis.request(),
    aiReplay: (decision, perception) => symbiosis.replay(decision, perception),
    relay: (id) => { if (mode === 'running') runRules = symbiosis.relayAttempt(id); return debugSnapshot(); },
    version,
    toggleCamera: toggleCameraMode,
    setCameraMode: applyCameraMode,
    snapshot: debugSnapshot,
    start: startRun,
    retry: startRun,
    title: returnToTitle,
    pause: debugPause,
    resume: debugResume,
    setPose: debugSetPose,
    advance: debugAdvance,
  };

  if (coasts.missing)ui.showToast(t('continuum.missing'),true,9000);
  else if (params.get('theme')?.startsWith('v2w') && !integrated(params.get('theme'))) {
    ui.showToast('Unsupported V2W stream version or world · 不支持该生成器或世界', true, 9000);
  } else if (autoStart || debugInputEnabled) void startRun();
};

const loseFocus = (): void => {
  packageCaptureRequested = false;
  discardSurfaceMotion();
  if (mode === 'running') actionRouter.route('menu');
  keyboard.reset();
  gamepad.suspend();
  voiceRadio.cancelPreview();
  voiceRadio.update(false, symbiosis.radio.current());
};
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    lastFrameTime = performance.now();
    stepRunner.reset();
  } else {
    loseFocus();
  }
});

window.addEventListener('blur', loseFocus);
window.addEventListener('pointerdown', event => { if (event.isTrusted) voiceRadio.unlock(); });
window.addEventListener('keydown', event => { if (event.isTrusted && !event.repeat) voiceRadio.unlock(); });
navigator.mediaDevices?.addEventListener('devicechange', () => {
  voiceRadio.cancelPreview();
  voiceRadio.update(voiceAvailable(), symbiosis.radio.current(), true);
});
window.addEventListener('pagehide', () => {rememberCoast();voiceRadio.dispose();music.dispose();});

window.addEventListener('skimmer:webgl-context-lost', () => {
  actionRouter.clear();
  debugPause();
  ui.showFatal(t('main.webgl2ContextLostReloadThePage'));
});

window.addEventListener('beforeunload', () => {
  voiceRadio.dispose();
  symbiosis.client.disconnect();
  companions.dispose();
  audio.dispose();
  if (currentImportedAircraft) disposeObject3D(currentImportedAircraft);
  aircraftLibrary.dispose();
  worldResources.close();
  if (renderer) renderer.dispose();
  else activeWorld?.dispose();
});

boot().catch((error: unknown) => {
  if (error instanceof WebGL2UnavailableError) {
    ui.showFatal(error.message);
  } else {
    const message = localizeDiagnostic(error instanceof Error ? error.message : String(error));
    ui.showFatal(t('main.startupFailedMessage', { message }));
    console.error(error);
  }
});
