import * as THREE from 'three';
import { isStreamTheme } from 'v2w-stream';
import { JetWake } from './jetWake';
import { Tide } from './tide';
import type { Interworld } from '../game/interworld';
import { SkyRelief } from './skyRelief';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import type { Attitude, Vec3 } from '../core/math';
import type { FlightState } from '../flight/flightModel';
import type { RenderableWorld, SpawnState } from '../world/renderWorld';
import type { WorldStats } from '../world/worldTypes';
import type { CameraMode, VisualStimulation } from '../config/experience';
import { EXPERIENCE_CONFIG } from '../config/experience';
import { FlightCameraRig } from './cameraRig';
import { createPetalField, type PetalField } from './petals';
import {
  createProceduralAircraft,
  type ProceduralAircraft,
} from './proceduralAircraft';
import { createSkyAtmosphere, type SkyAtmosphere } from './sky';
import { MirrorSky } from './mirrorSky';
import { createSpeedRibbons, type SpeedRibbons } from './speedRibbons';
import { CompanionRenderer } from './companions';
import type { AgentState } from '../companions/AgentController';
import { journeyProfile } from '../world/journeyWorlds';
import { JourneyGate } from './journeyGate';
import { CITY_SHADOW_LAYER, supportsSkyInversion } from '../world/worldConfig';
import { GpuFrameTimer } from './gpuFrameTimer';
import { DistrictSkyline } from './districtSkyline';
import type { DistrictAssets } from '../world/hybrid/importDistrict';

export class WebGL2UnavailableError extends Error {
  public constructor() {
    super('此游戏需要 WebGL2，但当前浏览器无法创建 WebGL2 上下文。请开启硬件加速或换用最新版桌面浏览器。');
    this.name = 'WebGL2UnavailableError';
  }
}

export interface RenderStats {
  skyline?: {state: DistrictSkyline['status']; count: number; decodeMs: number; offset:Vec3|null};
  gpuMs: number | null;
  calls: number;
  triangles: number;
  points: number;
  lines: number;
  fps: number;
  geometries: number;
  textures: number;
  inversionAngle: number;
  mirrorSky: ReturnType<MirrorSky['snapshot']>;
}

export interface RenderQuality {
  name: 'balanced' | 'high';
  pixelRatioCap: number;
  bloom: boolean;
}

const QUALITY_PRESETS: Record<RenderQuality['name'], RenderQuality> = {
  balanced: { name: 'balanced', pixelRatioCap: 1.5, bloom: true },
  high: { name: 'high', pixelRatioCap: 2, bloom: true },
};

class ScreenOutputPass extends OutputPass {
  public override render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget, deltaTime: number, maskActive: boolean): void {
    // EffectComposer checks needsSwap after render. Only offscreen output writes writeBuffer.
    this.needsSwap = !this.renderToScreen;
    super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
  }
}

export class GameRenderer {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly scene = new THREE.Scene();

  private readonly renderer: THREE.WebGLRenderer;
  private readonly relief = new SkyRelief();
  private readonly skyline: DistrictSkyline;
  private narrowEntrance = false;
  private skylineEnabled = true;
  private readonly gpuTimer: GpuFrameTimer;
  private readonly viewDirection = new THREE.Vector3();
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly cameraRig: FlightCameraRig;
  private readonly atmosphere: SkyAtmosphere;
  private readonly hemisphere = new THREE.HemisphereLight(0xffd5bd, 0x5c5365, 1.65);
  private readonly sun = new THREE.DirectionalLight(0xffd3ac, 3.4);
  private readonly mirrorSky = new MirrorSky();
  private readonly petals: PetalField;
  private readonly wake = new JetWake();
  private readonly tide = new Tide();
  private trip?: Interworld;

  public showInterworld(trip: Interworld){ this.trip = trip; }
  public surfacePulse(releasing: boolean){ this.wake.pulse(releasing); }

  private readonly speedRibbons: SpeedRibbons;
  private readonly proceduralAircraft: ProceduralAircraft;
  private readonly canyonMist = new THREE.Color(0x708c91);
  private readonly cloudMist = new THREE.Color(0xc9bb96);
  private readonly upperMist = new THREE.Color(0x9cbac1);
  private readonly builtInAircraftBounds: THREE.Box3;
  private aircraftBounds: THREE.Box3;
  private readonly aircraftMount = new THREE.Group();
  private readonly aircraftModelMount = new THREE.Group();
  private readonly companions = new CompanionRenderer();
  private readonly relayLine = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6),3)), new THREE.LineBasicMaterial({color:0xffe397,transparent:true,depthWrite:false}));
  private readonly shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(5.2, 1),
    new THREE.MeshBasicMaterial({ color: 0x53e5cf, wireframe: true, transparent: true, opacity: 0, depthWrite: false }));
  private externalAircraft: THREE.Object3D | null = null;
  private world: RenderableWorld | null;
  private readonly journeyGate = new JourneyGate();
  private inversion = 0;
  private readonly resizeObserver: ResizeObserver;
  private readonly softwareRasterizer: boolean;
  private staticTitle = false;
  private titleSkyline: string | undefined;
  private readonly aircraftEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private quality = QUALITY_PRESETS.balanced;
  private lastFrameTime = performance.now();
  private smoothedFps = 60;
  private drawnCalls = 0;
  private drawnTriangles = 0;
  private drawnPoints = 0;
  private drawnLines = 0;
  private disposed = false;
  private visualScale: number = EXPERIENCE_CONFIG.visuals.standardScale;

  public constructor(
    private readonly canvas: HTMLCanvasElement,
    world: RenderableWorld,
  ) {
    const context = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
      depth: false, // Scene depth lives on the composer's offscreen render target.
    });
    if (!context) throw new WebGL2UnavailableError();
    const debug = context.getExtension('WEBGL_debug_renderer_info');
    const rendererName = context.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER);
    this.softwareRasterizer = /swiftshader|llvmpipe|software rasterizer|microsoft basic render driver/i.test(rendererName);
    this.gpuTimer = new GpuFrameTimer(context);

    this.world = world;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      context,
      antialias: true,
      depth: false,
      powerPreference: 'high-performance',
    });
    this.skyline = new DistrictSkyline(this.renderer);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.01;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.info.autoReset = false;

    this.scene.fog = new THREE.FogExp2(0x6f4152, world.settings.config.fogDensity);
    this.scene.background = new THREE.Color(0x241723);
    this.scene.add(world.root);
    this.scene.add(this.journeyGate.group);
    this.scene.add(this.relayLine); this.relayLine.visible=false; this.relayLine.frustumCulled=false;
    const spawn = world.getSpawn();

    this.camera = new THREE.PerspectiveCamera(64, 1, 0.25, 2300);
    this.cameraRig = new FlightCameraRig(this.camera);

    this.atmosphere = createSkyAtmosphere();
    if (!world.kind && supportsSkyInversion(world.settings)) this.mirrorSky.setWorld(world.settings, 0x21152e, 0x9f4f66);
    this.atmosphere.setMirrorGround(this.mirrorSky.ground);
    this.scene.add(this.atmosphere.group, this.mirrorSky.group, this.relief.mesh);

    this.scene.add(this.hemisphere);
    const sun = this.sun;
    sun.position.copy(this.atmosphere.sunDirection).multiplyScalar(480);
    sun.castShadow = true;
    sun.shadow.camera.layers.enable(CITY_SHADOW_LAYER);
    // A CPU rasterizer pays for shadow resolution even when the colour
    // buffer is capped. Keep the pass, scale its own depth target too.
    const shadowSize = this.softwareRasterizer ? 512 : 1536;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.camera.near = 30;
    sun.shadow.camera.far = 1000;
    sun.shadow.camera.left = -330;
    sun.shadow.camera.right = 330;
    sun.shadow.camera.top = 330;
    sun.shadow.camera.bottom = -330;
    sun.shadow.bias = -0.00032;
    sun.shadow.normalBias = .62;
    this.scene.add(sun, sun.target);
    const rim = new THREE.DirectionalLight(0x53e5cf, 1.25);
    rim.position.set(250, 110, -500);
    this.scene.add(rim);

    this.proceduralAircraft = createProceduralAircraft();
    this.builtInAircraftBounds = new THREE.Box3().setFromObject(this.proceduralAircraft.group);
    this.aircraftBounds = this.builtInAircraftBounds;
    this.aircraftMount.name = 'aircraft-mount';
    this.aircraftModelMount.name = 'aircraft-model-mount';
    this.aircraftMount.add(this.aircraftModelMount);
    this.aircraftMount.add(this.shieldMesh);
    this.shieldMesh.visible = false;
    this.aircraftModelMount.add(this.proceduralAircraft.group);
    this.speedRibbons = createSpeedRibbons();
    this.scene.add(this.speedRibbons.object, this.wake.mesh, this.tide.group);
    this.scene.add(this.aircraftMount);
    this.scene.add(this.companions.mesh);

    this.petals = createPetalField();
    this.scene.add(this.petals.points);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.36, 0.31, 0.86);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new ScreenOutputPass());
    this.applyRealmAtmosphere(world);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();

    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    this.setAircraftTransform(spawn.position, {
      pitch: spawn.pitch,
      roll: 0,
      yaw: spawn.yaw,
    }, false);
    this.cameraRig.updateAttract(performance.now(), spawn.position);
  }

  public setQuality(name: RenderQuality['name']): void {
    this.quality = QUALITY_PRESETS[name];
    this.world?.setRenderQuality?.(name);
    this.bloomPass.enabled = this.quality.bloom;
    this.resize();
  }

  public getQuality(): RenderQuality {
    return { ...this.quality };
  }

  public setAircraftModel(model: THREE.Object3D | null): void {
    this.titleSkyline = undefined;
    if (this.externalAircraft) {
      this.aircraftModelMount.remove(this.externalAircraft);
      this.externalAircraft = null;
    }
    if (model) {
      this.externalAircraft = model;
      this.aircraftBounds = new THREE.Box3().setFromObject(model);
      model.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.castShadow = true;
          object.receiveShadow = true;
        }
      });
      this.aircraftModelMount.add(model);
      this.proceduralAircraft.group.visible = false;
    } else {
      this.aircraftBounds = this.builtInAircraftBounds;
      this.proceduralAircraft.group.visible = true;
    }
  }

  public getAircraftBounds(): THREE.Box3 {
    return this.aircraftBounds;
  }

  public setCameraMode(mode: CameraMode, immediate = false): void {
    this.cameraRig.setMode(mode, immediate);
  }
  public setCameraAnchor(anchor: Vec3 | null): void { this.cameraRig.setAnchor(anchor); }
  public releaseWorld(): void {
    this.wake.clear(); this.tide.group.visible = false;
    this.skyline.release();
    if (this.world) this.scene.remove(this.world.root);
    this.world = null;
    this.mirrorSky.clear();
    this.atmosphere.setMirrorGround(null);
    this.journeyGate.group.visible = false;
  }
  public setWorld(world:RenderableWorld,index:number):void {
    this.releaseWorld();this.world=world;this.scene.add(world.root);world.setRenderQuality?.(this.quality.name);
    const profile=index>0?journeyProfile(index):null;
    this.atmosphere.palette(profile?.top??0x21152e,profile?.mid??0x9f4f66,profile?.horizon??0xffb58f);
    if (!world.kind && supportsSkyInversion(world.settings)) this.mirrorSky.setWorld(world.settings, profile?.top ?? 0x21152e, profile?.mid ?? 0x9f4f66);
    this.atmosphere.setMirrorGround(this.mirrorSky.ground);
    this.scene.fog=new THREE.FogExp2(profile?.mid??0x6f4152,world.settings.config.fogDensity);
    this.applyRealmAtmosphere(world);
    this.journeyGate.group.visible=index===5;
    const spawn=world.getSpawn();this.journeyGate.group.position.set(spawn.position.x,spawn.position.y+30,spawn.position.z-260);
    this.setSkylineEnabled(this.skylineEnabled);
  }
  public setSkylineEnabled(enabled: boolean): void {
    this.titleSkyline = undefined;
    this.skylineEnabled = enabled;
    const district = (this.world as (RenderableWorld & {district?:DistrictAssets}) | null)?.district;
    const asset = district?.manifest.assets.find(a => a.role === 'splat');
    if (enabled && this.world && district && asset) void this.skyline.load(this.world.root, district.base, asset, district.collision.bounds);
    else this.skyline.release();
  }
  private applyRealmAtmosphere(world: RenderableWorld): void {
    this.atmosphere.setSilk(world.settings.theme==='silk-expanse',0);
    const dragon = world.settings.theme === 'dragonspine';
    const forge = world.settings.theme === 'worldforge';
    const abyss = (world as RenderableWorld & {district?: DistrictAssets}).district?.entry.key === 'verdant-abyss';
    const core = (world as RenderableWorld & {district?: DistrictAssets}).district?.entry.key === 'vertical-core';
    this.staticTitle = this.softwareRasterizer && (abyss || core);
    this.titleSkyline = undefined;
    const kinetic = world.settings.theme === 'kinetic-city';
    // Keep roughly two seconds of close structural shadows in the dense city.
    // Its tower batches span entire chunks, so an oversized projection also
    // draws many casters behind the camera. Preserve full depth for tall roofs.
    const nearCity = !world.kind && !world.settings.theme && world.settings.preset === 'city';
    const radius = nearCity ? 156 : 330;
    const shadow = this.sun.shadow;
    const size = this.softwareRasterizer ? 512 : nearCity ? 1024 : 1536;
    if (shadow.mapSize.x !== size) {
      shadow.dispose();
      shadow.map = null;
      shadow.mapPass = null;
      shadow.mapSize.set(size, size);
    }
    Object.assign(shadow.camera, {left:-radius, right:radius, top:radius, bottom:-radius});
    shadow.camera.updateProjectionMatrix();
    this.relief.set(core ? 'arcology' : abyss ? 'abyss' : dragon ? 'estuary' : forge ? 'forge' :
      kinetic ? 'arcology' : world.settings.theme === 'celestial-archipelago' ? 'islands' :
      !world.kind && !world.settings.theme ? 'sakura' : undefined, world.settings.seed);
    const changed = this.narrowEntrance !== abyss;
    this.narrowEntrance = abyss;
    if (changed && this.softwareRasterizer) this.resize();
    this.petals.points.visible = !dragon && !forge && !abyss;
    this.mirrorSky.group.visible = !dragon && !forge && !abyss;
    this.sun.color.setHex(abyss ? 0xffefd2 : 0xffd3ac);
    this.hemisphere.color.setHex(abyss ? 0xdaffff : 0xffd5bd);
    this.hemisphere.groundColor.setHex(abyss ? 0x584579 : 0x5c5365);
    this.bloomPass.strength = abyss ? .085 : .36;
    const experiment = (world as RenderableWorld & {district?: DistrictAssets}).district;
    if (import.meta.env.DEV && experiment?.entry.key === 'experiment') {
      const cave = experiment.manifest.worldId === 'luminous-subterra';
      const sky = experiment.manifest.worldId === 'celestial-archipelago';
      this.atmosphere.palette(...(cave ? [0x060c27,0x153556,0x259399] : sky ?
        [0x304786,0x73bddb,0xffdac0] : [0x181937,0x4d578d,0xfdbb96]) as [number,number,number]);
      this.scene.fog = new THREE.FogExp2(cave ? 0x143750 : sky ? 0x94cee4 : 0x746396, cave ? .0027 : .00072);
      this.bloomPass.strength = .09;
      this.mirrorSky.group.visible = this.petals.points.visible = false;
      this.sun.color.setHex(cave ? 0x819ad5 : 0xffe4da);
      this.hemisphere.color.setHex(cave ? 0x77b9d4 : 0xb9edff);
    }
    const theme = world.settings.theme;
    const palettes = {
      'celestial-archipelago': [0x183678, 0x66bcdd, 0xffe1b2, 0x9dccdf, .00227, 0xffeed0, 0xbfefff, 0x826e96],
      'silk-expanse': [0x130f3e, 0x544483, 0xffaf90, 0x65528c, .00236, 0xffddc9, 0xb0dfff, 0x905386],
      'luminous-subterra': [0x050b22, 0x122641, 0x193853, 0x123154, .0041, 0x97b2fa, 0x96f4ff, 0x855f96],
    } as const;
    if (theme && Object.hasOwn(palettes,theme)) {
      const [top,mid,horizon,fog,density,sun,sky,bounce] = palettes[theme as keyof typeof palettes];
      this.atmosphere.palette(top,mid,horizon);
      this.atmosphere.setMirrorGround(null);
      this.scene.fog = new THREE.FogExp2(fog,density);
      this.petals.points.visible = this.mirrorSky.group.visible = false;
      this.bloomPass.strength = .095;
      this.sun.color.setHex(sun);
      this.hemisphere.color.setHex(sky);
      this.hemisphere.groundColor.setHex(bounce);
    }
    if (core || kinetic) {
      this.atmosphere.palette(...(core ? [0x293655,0x8c7194,0xffd694] : [0x13203d,0x45798f,0xe7b996]) as [number,number,number]);
      this.scene.fog = new THREE.FogExp2(core ? 0xc28a83 : 0x7799a2,core ? .00155 : .0019);
      this.petals.points.visible = false;
      this.bloomPass.strength = core ? .17 : .13;
      this.sun.color.setHex(0xffddaa);
      this.hemisphere.color.setHex(0xc7edff);
      this.hemisphere.groundColor.setHex(core ? 0x8d636d : 0x607b87);
    }
    if (abyss) {
      this.atmosphere.palette(0x182f60, 0x71c3ca, 0xffe3ac);
      this.atmosphere.setMirrorGround(null);
      this.scene.fog = new THREE.FogExp2(0x89cbcb, .00122);
    }
    if (forge) {
      this.atmosphere.palette(0x282341, 0x987372, 0xffd9a5);
      this.atmosphere.setMirrorGround(null);
      this.scene.fog = new THREE.FogExp2(0xcc9982, .00184);
    }
    if (dragon) {
      this.atmosphere.palette(0x10334b, 0x91bfaf, 0xffda99);
      this.atmosphere.setMirrorGround(null);
      this.scene.fog = new THREE.FogExp2(0x9dbfb5, .00136);
    }
  }
  public setInversion(angle:number):void {this.inversion=angle;}
  public configureWorldTextures(loader: KTX2Loader): void { loader.detectSupport(this.renderer); }
  public setCompanions(agents: readonly AgentState[], origin: Vec3): void { this.companions.update(agents, origin); }
  public setRelay(flash:{from:Vec3;to:Vec3;until:number}|null,time:number,origin:Vec3):void {
    this.relayLine.visible=!!flash&&flash.until>time;
    if(!flash||!this.relayLine.visible)return;
    const attribute=this.relayLine.geometry.getAttribute('position');
    attribute.setXYZ(0,flash.from.x-origin.x,flash.from.y-origin.y,flash.from.z-origin.z);
    attribute.setXYZ(1,flash.to.x-origin.x,flash.to.y-origin.y,flash.to.z-origin.z);attribute.needsUpdate=true;
    this.relayLine.material.opacity=Math.min(1,flash.until-time);
  }
  public setShieldImpact(intensity: number): void {
    this.shieldMesh.visible = intensity > 0;
    this.shieldMesh.material.opacity = Math.max(0, Math.min(0.65, intensity * 0.6));
  }

  public setVisualStimulation(level: VisualStimulation): void {
    const reduced = level === 'reduced';
    this.visualScale = reduced ? EXPERIENCE_CONFIG.visuals.reducedScale : EXPERIENCE_CONFIG.visuals.standardScale;
    this.cameraRig.setComfortMode(reduced);
  }

  public getCameraSnapshot(): ReturnType<FlightCameraRig['getSnapshot']> {
    return this.cameraRig.getSnapshot();
  }

  public snapCamera(state: FlightState): void {
    this.cameraRig.snapTo(state);
  }

  public shiftRenderOrigin(delta: Vec3): void {
    this.cameraRig.shiftRenderOrigin(delta);
    this.wake.rebase(delta);
  }

  public renderTitle(now: number, reading = false): void {
    if(!this.world){this.draw(now);return;}
    // On software WebGL the moving title can queue several canyon frames
    // before the first click. Keep the last complete image between changes
    // to the static district. The menu and flight loop still tick normally.
    // Avoid queuing the attract animation behind settings or the guide.
    // Invalidation still redraws changed previews, and closing resumes motion.
    if ((this.staticTitle || (reading && this.softwareRasterizer)) &&
        this.titleSkyline === this.skyline.status) return;
    this.titleSkyline = this.skyline.status;
    this.aircraftModelMount.visible = true;
    this.atmosphere.update(now);
    const spawn = this.world.getSpawn();
    this.cameraRig.updateAttract(now, spawn.position, this.narrowEntrance);
    const bob = Math.sin(now * 0.0012) * 0.35;
    this.setAircraftTransform(
      {
        x: spawn.position.x,
        y: spawn.position.y + bob,
        z: spawn.position.z,
      },
      { pitch: spawn.pitch, roll: Math.sin(now * 0.0007) * 0.07, yaw: spawn.yaw },
      false,
    );
    this.petals.update(1 / 60, spawn.position);
    this.speedRibbons.hide();
    this.wake.clear(); this.tide.group.visible = false;
    this.draw(now);
  }

  public renderFlight(state: FlightState, dt: number, now: number, proximity = 0, gliding = false, flow?: import('./cameraRig').SurfaceFlowView): void {
    this.titleSkyline = undefined;
    if (this.world?.settings.theme === 'dragonspine' && this.scene.fog instanceof THREE.FogExp2) {
      const altitude=state.position.y;
      const low=THREE.MathUtils.smoothstep(altitude,-110,420);
      const high=THREE.MathUtils.smoothstep(altitude,470,910);
      this.scene.fog.color.lerpColors(this.canyonMist,this.cloudMist,low).lerp(this.upperMist,high);
      this.scene.fog.density=.00088-.00038*high+.00018*(1-low);
    }
    this.atmosphere.update(now);
    const world = this.world;
    const origin = isStreamTheme(world?.settings.theme) ? world?.getRenderOrigin?.() : undefined;
    if (origin && world?.settings.theme==='silk-expanse') {
      this.atmosphere.setSilk(true,((origin.z+state.position.z)*.00145+(origin.x+state.position.x)*.00088)*this.visualScale);
    }
    const clearance = origin && world?.queryNearest ? (p:Vec3, reach:number) =>
      world.queryNearest!({x:p.x+origin.x,y:p.y+origin.y,z:p.z+origin.z},reach)?.distance ?? reach : undefined;
    this.cameraRig.update(dt, state, proximity, this.visualScale, flow, clearance);
    const pilot = this.camera.position;
    const p = state.position;
    this.aircraftModelMount.visible = this.cameraRig.getSnapshot().blend < .96 &&
      Math.hypot(pilot.x-p.x,pilot.y-p.y,pilot.z-p.z)>6;
    if(this.inversion)this.camera.rotateZ(this.inversion);
    this.setAircraftTransform(state.position, state.attitude, state.boosting);
    this.petals.update(dt, state.position);
    this.speedRibbons.update(state.speed, state.boosting, dt, proximity, this.visualScale, state.control.yaw);
    if(this.trip) this.tide.update(this.trip,state,world?.getRenderOrigin?.() ?? {x:0,y:0,z:0},this.visualScale);
    const span = (this.aircraftBounds.max.x-this.aircraftBounds.min.x)*.462;
    this.wake.update(state,proximity,gliding,this.visualScale,!!this.trip?.resonance,this.aircraftModelMount.visible,span);
    this.draw(now);
  }

  public getStats(): RenderStats {
    return {
      gpuMs: this.gpuTimer.milliseconds,
      skyline: {state:this.skyline.status,count:this.skyline.count,decodeMs:this.skyline.decodeMs,offset:this.skyline.offset},
      calls: this.drawnCalls,
      triangles: this.drawnTriangles,
      points: this.drawnPoints,
      lines: this.drawnLines,
      fps: this.smoothedFps,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      inversionAngle:this.inversion,
      mirrorSky: this.mirrorSky.snapshot(this.camera),
    };
  }

  public getWorldStats(): WorldStats {
    return this.world?.getStats()??{chunks:0,buildings:0,bridges:0,islands:0,collisionTriangles:0,renderTriangles:0};
  }

  public getWorldSpawn(): SpawnState {
    return this.world?.getSpawn()??{position:{x:0,y:24,z:120},yaw:0,pitch:0,speed:66};
  }

  public getWorldFingerprint(): number {
    return this.world?.getFingerprint()??0;
  }

  public resize(): void {
    if (this.disposed) return;
    this.titleSkyline = undefined;
    const width = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    // Software WebGL can spend seconds shading each full-screen canyon frame,
    // blocking title input. Bound the 3D buffer only. DOM, FOV, fixed simulation
    // steps and both visual passes keep the same semantics across a world swap.
    const budget = this.narrowEntrance && this.softwareRasterizer ? Math.sqrt(640 * 360 / (width * height)) : Infinity;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, this.quality.pixelRatioCap, budget);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.skyline.release();
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.gpuTimer.dispose();
    this.composer.dispose();
    this.proceduralAircraft.dispose();
    this.shieldMesh.geometry.dispose(); this.shieldMesh.material.dispose();
    this.companions.dispose();
    this.relayLine.geometry.dispose();this.relayLine.material.dispose();
    this.relief.dispose();
    this.atmosphere.dispose();
    this.mirrorSky.dispose();
    this.petals.dispose();
    this.speedRibbons.dispose();
    this.wake.dispose(); this.tide.dispose();
    this.world?.dispose();
    this.journeyGate.dispose();
    this.renderer.dispose();
  }

  private setAircraftTransform(position: Vec3, attitude: Attitude, boosting: boolean): void {
    this.aircraftMount.position.set(position.x, position.y, position.z);
    this.aircraftEuler.set(attitude.pitch, attitude.yaw, attitude.roll, 'YXZ');
    this.aircraftMount.quaternion.setFromEuler(this.aircraftEuler);
    this.proceduralAircraft.exhaust.visible = this.proceduralAircraft.group.visible;
    const pulse = 0.78 + Math.sin(performance.now() * 0.018) * 0.08;
    this.proceduralAircraft.exhaust.scale.set(
      boosting ? 1.15 : 0.72,
      boosting ? 1.15 : 0.72,
      boosting ? 2.3 * pulse : 0.75 * pulse,
    );
  }

  private draw(now: number): void {
    if (this.skyline.status === 'visible') this.skyline.follow(this.camera.position);
    this.relief.mesh.position.copy(this.camera.position);
    this.atmosphere.follow(this.camera);
    // Move the orthographic shadow volume with the flight camera. Quantise to
    // texel-sized increments to avoid shimmering after an origin change.
    const spacing = 2 * this.sun.shadow.camera.right / this.sun.shadow.mapSize.width;
    this.sun.target.position.copy(this.camera.position).divideScalar(spacing).round().multiplyScalar(spacing);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.atmosphere.sunDirection,480);
    this.mirrorSky.follow(this.camera);
    const frameMs = now - this.lastFrameTime;
    const instantFps = 1000 / Math.max(1, frameMs);
    this.lastFrameTime = now;
    this.smoothedFps = this.smoothedFps * 0.94 + instantFps * 0.06;
    this.renderer.info.reset();
    const measuring = this.gpuTimer.begin(now);
    this.composer.render();
    if (measuring) this.gpuTimer.end();
    this.world?.observeRender?.(frameMs, this.gpuTimer.milliseconds, this.camera.getWorldDirection(this.viewDirection));
    this.drawnCalls = this.renderer.info.render.calls;
    this.drawnTriangles = this.renderer.info.render.triangles;
    this.drawnPoints = this.renderer.info.render.points;
    this.drawnLines = this.renderer.info.render.lines;
  }

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.skyline.release();
    window.dispatchEvent(new CustomEvent('skimmer:webgl-context-lost'));
  };
}

export type { FlightState };
