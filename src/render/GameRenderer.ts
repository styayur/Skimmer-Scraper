import { ContinuumLight } from './continuumLight';
import type { CoastView } from '../game/continuumRun';
import { integrated, isCoast, isTidal, tidalName } from '../world/integration';
import { tidalAir } from './tidalWeather';
import { topology } from '../world/spatialTopology';
import { Propulsion } from './propulsion';
import * as THREE from 'three';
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
import { WindFlock } from './WindFlock';
import type { Migration } from '../game/migration';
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
  private readonly skyline: DistrictSkyline;
  private narrowEntrance = false;
  private skylineEnabled = true;
  private readonly gpuTimer: GpuFrameTimer;
  private readonly viewDirection = new THREE.Vector3();
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly cameraRig: FlightCameraRig;
  private readonly coast = new ContinuumLight();
  private readonly atmosphere: SkyAtmosphere;
  private readonly hemisphere = new THREE.HemisphereLight(0xffd5bd, 0x5c5365, 1.65);
  private sampleSpace?:ReturnType<typeof topology>;
  private readonly eyeDelta=new THREE.Vector3();
  private readonly eyeSample=new THREE.Vector3();
  private readonly cavernSky=new THREE.Color(0x95c6ed);
  private readonly daySky=new THREE.Color(0xffebcd);
  private readonly cavernSun=new THREE.Color(0x98c8ff);
  private readonly daySun=new THREE.Color(0xffddad);
  private readonly sun = new THREE.DirectionalLight(0xffd3ac, 3.4);
  private readonly mirrorSky = new MirrorSky();
  private readonly petals: PetalField;
  private readonly propulsion: Propulsion;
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
  private baseDensity=0;
  private readonly flock=new WindFlock();
  private readonly journeyGate = new JourneyGate();
  private inversion = 0;
  private readonly resizeObserver: ResizeObserver;
  private readonly softwareRasterizer: boolean;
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
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;

    this.scene.fog = new THREE.FogExp2(0x6f4152, world.settings.config.fogDensity);
    this.scene.background = new THREE.Color(0x241723);
    this.scene.add(world.root);
    this.scene.add(this.journeyGate.group,this.flock.mesh);
    this.journeyGate.configure(world,!world.kind);
    this.scene.add(this.relayLine); this.relayLine.visible=false; this.relayLine.frustumCulled=false;
    const spawn = world.getSpawn();

    this.camera = new THREE.PerspectiveCamera(64, 1, 0.25, 2300);
    this.cameraRig = new FlightCameraRig(this.camera);

    this.atmosphere = createSkyAtmosphere();
    if (!world.kind && supportsSkyInversion(world.settings)) this.mirrorSky.setWorld(world.settings, 0x21152e, 0x9f4f66);
    this.atmosphere.setMirrorGround(this.mirrorSky.ground);
    this.scene.add(this.coast.group,this.atmosphere.group, this.mirrorSky.group);

    this.scene.add(this.hemisphere);
    const sun = this.sun;
    sun.position.copy(this.atmosphere.sunDirection).multiplyScalar(480);
    sun.castShadow = true;
    sun.shadow.camera.layers.enable(CITY_SHADOW_LAYER);
    const shadowPixels = this.softwareRasterizer ? 1024 : 1536;
    sun.shadow.mapSize.set(shadowPixels, shadowPixels);
    sun.shadow.camera.near = 30;
    sun.shadow.camera.far = 1000;
    sun.shadow.camera.left = -330;
    sun.shadow.camera.right = 330;
    sun.shadow.camera.top = 330;
    sun.shadow.camera.bottom = -330;
    sun.shadow.bias = -0.0002;
    sun.shadow.normalBias = .12;
    sun.shadow.radius = 2;
    this.scene.add(sun, sun.target);
    const fill=new THREE.DirectionalLight(0xcde7ff,1.15);
    fill.position.set(-240,340,190);
    this.scene.add(fill);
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
    this.aircraftMount.add(this.speedRibbons.object);
    this.scene.add(this.aircraftMount);
    this.scene.add(this.companions.mesh);

    this.petals = createPetalField();
    this.scene.add(this.petals.points);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.36, 0.31, 0.86);
    // One non-finite HDR sample can contaminate every mip of UnrealBloomPass.
    // Reject it at extraction, before the first blur, including for user GLBs.
    const bright=this.bloomPass.materialHighPassFilter;
    bright.fragmentShader=bright.fragmentShader.replace('float v = luminance',`
      if(any(isnan(texel)) || any(isinf(texel))){
        gl_FragColor=vec4(0.);
        return;
      }
      float v = luminance`);
    this.composer.addPass(this.bloomPass);
    const output=new ScreenOutputPass();
    this.propulsion=new Propulsion(output);
    this.aircraftModelMount.add(this.propulsion.group);
    this.propulsion.mount(this.proceduralAircraft.group);
    this.propulsion.group.visible=false;
    this.composer.addPass(output);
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

  // On software WebGL the 1024² shadow pass and bloom pyramid cost more
  // fragments than the scene. Keep the full geometry and all close-range
  // inlays; the High setting always restores both lighting passes.
  private get compactPort(){
    return this.softwareRasterizer && this.quality.name==='balanced' && isCoast(this.world?.settings.theme);
  }
  private configurePasses(){
    this.bloomPass.enabled = this.quality.bloom && !this.compactPort;
    this.renderer.shadowMap.enabled = !this.compactPort;
  }
  public setQuality(name: RenderQuality['name']): void {
    this.quality = QUALITY_PRESETS[name];
    this.world?.setRenderQuality?.(name);
    this.configurePasses();
    this.resize();
  }

  public getQuality(): RenderQuality {
    return { ...this.quality };
  }

  public setAircraftModel(model: THREE.Object3D | null): void {
    this.propulsion.mount(model??this.proceduralAircraft.group);
    this.cameraRig.setSpan(model?.getObjectByName('Thruster0')?new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).x:8);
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
    this.skyline.release();
    this.coast.reset();
    if (this.world) this.scene.remove(this.world.root);
    this.world = null;
    this.mirrorSky.clear();
    this.atmosphere.setMirrorGround(null);
    this.journeyGate.group.visible = false;
    this.flock.mesh.visible=false;
  }
  public setWorld(world:RenderableWorld,index:number):void {
    this.releaseWorld();this.world=world;this.scene.add(world.root);world.setRenderQuality?.(this.quality.name);
    const profile=index>0?journeyProfile(index):null;
    this.atmosphere.palette(profile?.top??0x21152e,profile?.mid??0x9f4f66,profile?.horizon??0xffb58f);
    if (!world.kind && supportsSkyInversion(world.settings)) this.mirrorSky.setWorld(world.settings, profile?.top ?? 0x21152e, profile?.mid ?? 0x9f4f66);
    this.atmosphere.setMirrorGround(this.mirrorSky.ground);
    this.scene.fog=new THREE.FogExp2(profile?.mid??0x6f4152,world.settings.config.fogDensity);
    this.applyRealmAtmosphere(world);
    this.journeyGate.configure(world,!world.kind || !!(world as RenderableWorld & {district?:DistrictAssets}).district);
    this.setSkylineEnabled(this.skylineEnabled);
  }
  public setSkylineEnabled(enabled: boolean): void {
    this.skylineEnabled = enabled;
    const district = (this.world as (RenderableWorld & {district?:DistrictAssets}) | null)?.district;
    const asset = district?.manifest.assets.find(a => a.role === 'splat');
    if (enabled && this.world && district && asset) void this.skyline.load(this.world.root, district.base, asset, district.collision.bounds);
    else this.skyline.release();
  }
  private applyRealmAtmosphere(world: RenderableWorld): void {
    const district=(world as RenderableWorld & {district?:DistrictAssets}).district;
    const id=district?.entry.key??world.settings.theme??'city';
    this.sampleSpace=integrated(id) || (world.kind && !district) ? undefined : topology(id,world.settings.seed);
    this.sun.intensity=3.4;
    this.hemisphere.intensity=1.65;
    this.camera.far=3200;
    this.camera.updateProjectionMatrix();
    const dragon = world.settings.theme === 'dragonspine';
    const forge = world.settings.theme === 'worldforge';
    const abyss = (world as RenderableWorld & {district?: DistrictAssets}).district?.entry.key === 'verdant-abyss';
    this.narrowEntrance = abyss;
    this.configurePasses();
    if (this.softwareRasterizer) this.resize();
    this.petals.points.visible = !dragon && !forge && !abyss;
    this.mirrorSky.group.visible = !dragon && !forge && !abyss;
    this.sun.color.setHex(abyss ? 0xffefd2 : 0xffd3ac);
    this.hemisphere.color.setHex(abyss ? 0xdaffff : 0xffebd9);
    this.hemisphere.groundColor.setHex(abyss ? 0x584579 : 0x927a90);
    this.bloomPass.strength = abyss ? .085 : .19;
    const theme=world.settings.theme;
    this.atmosphere.setSilk(theme==='silk-expanse',0);
    this.atmosphere.setClouds(0,0,0,false);
    this.atmosphere.sunDirection.set(-.45,.24,-.86).normalize();
    this.atmosphere.setNight(0);
    delete this.scene.userData.tidalAir;
    if(world.settings.atlas){
      this.atmosphere.setMirrorGround(null);
      this.scene.fog=new THREE.FogExp2(0xc19396,.00114);
      this.petals.points.visible=this.mirrorSky.group.visible=false;
      this.bloomPass.strength=.115;
    }
    if(isTidal(theme)){
      const cold=tidalName(theme)==='snowmelt';
      if(cold)this.atmosphere.palette(0x253757,0x78a2b9,0xffdfba);
      else this.atmosphere.palette(0x3b3761,0xad6876,0xffbc8c);
      this.atmosphere.setMirrorGround(null);
      this.scene.fog=new THREE.FogExp2(cold?0xa8c3cb:0xdba495,.00092);
      this.sun.color.setHex(cold?0xffe5c6:0xffd1a0);
      this.hemisphere.color.setHex(cold?0xd5f0ff:0xffeee2);
      this.hemisphere.groundColor.setHex(cold?0x8e8ea4:0xaa7b83);
      this.bloomPass.strength=.125;
      this.petals.points.visible=this.mirrorSky.group.visible=false;
    }
    const palettes = {
      'v2w014-shipyard': [0x122d4b, 0x60828d, 0xffbf86, 0xcfa691, .0012, 0xffc282, 0xdeeeff, 0x745e78],
      'v2w014-strait': [0x1c5091, 0x72c6cf, 0xffe5b9, 0x99cbc8, .00106, 0xffead4, 0xc2f5ff, 0x73879c],
      'v2w014-highport': [0x171c4d, 0x946481, 0xff996c, 0xcc8d86, .00122, 0xffba7a, 0xffdbdf, 0x72618e],
      'celestial-archipelago': [0x183678, 0x66bcdd, 0xffe1b2, 0x9dccdf, .00095, 0xffeed0, 0xbfefff, 0x826e96],
      'silk-expanse': [0x130f3e, 0x544483, 0xffaf90, 0x65528c, .00105, 0xffddc9, 0xb0dfff, 0x905386],
      'luminous-subterra': [0x234763, 0x98c5c4, 0xf2d7ac, 0x394761, .0011, 0x97b2fa, 0x96f4ff, 0x855f96],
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
    if (abyss) {
      this.atmosphere.palette(0x1c2d69, 0x69c9db, 0xffd69e);
      this.atmosphere.setMirrorGround(null);
      this.scene.fog = new THREE.FogExp2(0x92cbd0, .00082);
    }
    if (world.settings.theme==='kinetic-city' && world.settings.paletteHue===undefined)
      this.atmosphere.palette(0x151e4b,0x466394,0xffc78b);
    if (forge) {
      this.atmosphere.palette(0x28334d, 0x8ea8a4, 0xefbd96);
      this.atmosphere.setMirrorGround(null);
      this.scene.fog = new THREE.FogExp2(0xa1adab, .0011);
    }
    if (dragon) {
      this.atmosphere.palette(0x183849, 0xa1b5a1, 0xffce8e);
      this.atmosphere.setMirrorGround(null);
      this.scene.fog = new THREE.FogExp2(0xc0bd9f, .00075);
    }
    if(id==='vertical-core'){
      this.scene.fog=new THREE.FogExp2(0x9b8490,.00072);
      this.hemisphere.groundColor.setHex(0xc7b8a9);
    }
    if(this.scene.fog instanceof THREE.FogExp2)this.baseDensity=this.scene.fog.density;
  }
  public migration(state:FlightState,view:ReturnType<Migration['snapshot']>){
    this.flock.update(state,view,this.visualScale);
  }
  public crossing(state:FlightState,journey:import('../game/skyJourney').SkyJourney,now:number){
    this.journeyGate.update(state,journey.phase,journey.progress,now,this.visualScale);
  }
  public setInversion(angle:number):void {this.inversion=angle;}
  public configureWorldTextures(loader: KTX2Loader): void { loader.detectSupport(this.renderer); }
  public setCompanions(agents: readonly AgentState[], origin: Vec3): void { this.companions.update(agents, origin, this.camera.position); }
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

  public shiftRenderOrigin(delta: Vec3, cameraOnly = false): void {
    this.cameraRig.shiftRenderOrigin(delta);
    if (!cameraOnly) this.journeyGate.rebase(delta);
  }

  public renderTitle(now: number): void {
    this.flock.mesh.visible=false;
    if(!this.world){this.draw(now);return;}
    this.aircraftModelMount.visible = true;
    this.atmosphere.update(now);
    const spawn = this.world.getSpawn();
    this.lightSpace(spawn.position);
    this.coast.reset();
    this.tidalLight(spawn.position,0);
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
    this.propulsion.update(.016,now,false,this.visualScale,this.camera,false);
    this.speedRibbons.hide();
    this.draw(now);
  }

  public directCoast(view?:CoastView){this.coast.view=view}

  private tidalLight(p:Vec3,t:number) {
    if(!this.world||(!isTidal(this.world.settings.theme)&&!isCoast(this.world.settings.theme)))return;
    const origin=this.world.getRenderOrigin?.();
    const x=p.x+(origin?.x??0),z=p.z+(origin?.z??0);
    const map=this.world.settings.atlas;
    const air=tidalAir(this.world.settings.seed,t+(map?.tick??0)/120,x,z);
    this.scene.userData.tidalAir=air;
    if(map&&this.scene.fog instanceof THREE.FogExp2){
      const {day,cover,fog,phase,top,mid,horizon}=this.coast.frame(map,p,origin??{x:0,y:0,z:0},air,this.visualScale);
      this.atmosphere.palette(top,mid,horizon);
      this.atmosphere.setNight(1-day);
      this.atmosphere.setClouds((x-air.driftX)/850,(z-air.driftZ)/850,cover,true);
      this.atmosphere.sunDirection.set(-.45*Math.cos(phase),.11+.48*Math.abs(Math.sin(phase)),-.86).normalize();
      this.sun.color.copy(this.coast.sun);
      this.sun.intensity=.72+day*(3.22-1.1*cover);
      this.hemisphere.color.setHex(horizon);
      this.hemisphere.intensity=1.13+day*.86;
      this.scene.fog.color.copy(this.coast.mist);
      this.scene.fog.density=this.baseDensity*fog*(1-.55*THREE.MathUtils.smoothstep(p.y,180,1400));
      return;
    }
    this.atmosphere.setClouds((x-air.driftX)/850,(z-air.driftZ)/850,air.cover,true);
    this.sun.intensity=3.35-1.16*air.cover;
    this.hemisphere.intensity=1.7+.23*air.cover;
    if(this.scene.fog instanceof THREE.FogExp2)
      this.scene.fog.density=(isCoast(this.world.settings.theme) ? this.baseDensity*(.93+.42*air.cover) : .00075+.0005*air.cover)*(1-.42*THREE.MathUtils.smoothstep(p.y,240,1200));
  }

  private lightSpace(p:Vec3){
    if(!this.sampleSpace||!this.world)return;
    const origin=this.world.getRenderOrigin?.();
    const {exposure}=this.sampleSpace({x:p.x+(origin?.x??0),y:p.y,z:p.z+(origin?.z??0)});
    const cave=this.world.settings.theme==='luminous-subterra';
    this.sun.intensity=cave?1.15+2.35*exposure:2.95+.45*exposure;
    this.hemisphere.intensity=cave?1.38+.42*exposure:1.55+.13*exposure;
    if(cave){
      this.hemisphere.color.lerpColors(this.cavernSky,this.daySky,exposure);
      this.sun.color.lerpColors(this.cavernSun,this.daySun,exposure);
      if(this.scene.fog instanceof THREE.FogExp2){
        this.scene.fog.color.setHex(0x34425b).lerp(this.daySky,.72*exposure);
        this.scene.fog.density=.0011-.00044*exposure;
      }
    }
    // The optically dense layer follows the local relief, allowing
    // high approaches to read the valleys and distant deck structure.
    if(this.scene.fog instanceof THREE.FogExp2 && !cave && this.world.settings.theme!=='dragonspine'){
      const climb=THREE.MathUtils.smoothstep(p.y,220,1400);
      this.scene.fog.density=this.baseDensity*(1-.58*climb);
    }
    const far=Math.max(5200,Math.ceil(Math.abs(p.y)/500)*2500);
    if(this.camera.far!==far){this.camera.far=far;this.camera.updateProjectionMatrix();}
  }

  // Retract only the view, along the aircraft-to-eye segment. Conservative
  // distance steps also catch a thin soffit between two clear endpoints.
  private clearChaseView(p:Vec3){
    const world=this.world;
    if(!world?.queryNearest||this.cameraRig.getMode()!=='chase')return;
    const origin=world.getRenderOrigin?.();
    const ray=this.eyeDelta.copy(this.camera.position).sub(p);
    const length=ray.length();
    if(length<.1)return;
    ray.divideScalar(length);
    let along=0;
    for(let i=0;i<14;i++){
      this.eyeSample.copy(p).addScaledVector(ray,along);
      if(origin)this.eyeSample.add(origin);
      const hit=world.queryNearest(this.eyeSample,length-along+.75);
      if(!hit)return;
      if(hit.distance<.78||i===13){
        this.camera.position.copy(p).addScaledVector(ray,Math.max(0,along-.2));
        if(along<4)this.aircraftModelMount.visible=false;
        return;
      }
      along+=hit.distance-.72;
      if(along>=length)return;
    }
  }

  private photo:{yaw:number;pitch:number;zoom:number;frame?:import('../game/tidalRun').CameraSample}|null=null;
  private saveFrame:((blob:Blob)=>void)|null=null;
  public setPhoto(pose:typeof this.photo) {
    this.photo=pose;
    if(!pose)this.saveFrame=null;
  }
  public savePhoto(receive:(blob:Blob)=>void) {
    if(this.photo)this.saveFrame=receive;
  }
  private renderPhoto(state:FlightState,now:number) {
    const {yaw,pitch,zoom,frame}=this.photo!;
    const c=this.camera, eye=c.position.clone(),rotation=c.quaternion.clone(),original=c.zoom;
    const target=new THREE.Vector3().copy(frame?.position??state.position);
    this.tidalLight(target,frame?frame.tick/120:state.elapsed);
    const offset=eye.clone().sub(state.position);
    const visible=this.aircraftModelMount.visible;
    try {
      if(frame){
        this.setAircraftTransform(frame.position,frame.attitude,false);
        this.aircraftModelMount.visible=true;
        // Match the orbit to the recorded attitude, independent of camera mode.
        offset.set(0,4,Math.max(12,offset.length())).applyEuler(new THREE.Euler(
          frame.attitude.pitch,frame.attitude.yaw,0,'YXZ'));
      }
      if(offset.length()>1) {
        const orbit=new THREE.Spherical().setFromVector3(offset);
        orbit.theta+=yaw;
        orbit.phi=THREE.MathUtils.clamp(orbit.phi-pitch,.08,Math.PI-.08);
        c.position.copy(target).add(offset.setFromSpherical(orbit));
        c.lookAt(target);
      }else {
        c.rotateY(-yaw);c.rotateX(pitch);
      }
      c.zoom=zoom;c.updateProjectionMatrix();
      this.draw(now);
      const receive=this.saveFrame;
      if(receive){
        this.saveFrame=null;
        this.renderer.domElement.toBlob(blob=>{if(blob)receive(blob)},'image/png');
      }
    }finally{
      if(frame){
        this.setAircraftTransform(state.position,state.attitude,state.boosting);
        this.aircraftModelMount.visible=visible;
      }
      c.position.copy(eye);c.quaternion.copy(rotation);c.zoom=original;c.updateProjectionMatrix();
    }
  }

  public renderFlight(state: FlightState, dt: number, now: number, proximity = 0, gliding = false, flow?: import('./cameraRig').SurfaceFlowView): void {
    if(this.photo)return this.renderPhoto(state,now);
    if (this.world?.settings.theme === 'dragonspine' && this.scene.fog instanceof THREE.FogExp2) {
      const altitude=state.position.y;
      const low=THREE.MathUtils.smoothstep(altitude,-110,420);
      const high=THREE.MathUtils.smoothstep(altitude,470,910);
      this.scene.fog.color.lerpColors(this.canyonMist,this.cloudMist,low).lerp(this.upperMist,high);
      this.scene.fog.density=.00088-.00038*high+.00018*(1-low);
    }
    this.aircraftModelMount.visible = this.cameraRig.getMode() === 'chase' && this.cameraRig.getSnapshot().blend < 0.96;
    this.atmosphere.update(now);
    this.lightSpace(state.position);
    this.tidalLight(state.position,state.elapsed);
    this.cameraRig.update(dt, state, proximity, this.visualScale, flow);
    this.clearChaseView(state.position);
    if(this.inversion)this.camera.rotateZ(this.inversion);
    this.setAircraftTransform(state.position, state.attitude, state.boosting);
    this.petals.update(dt, state.position);
    this.propulsion.update(dt,now,state.boosting,this.visualScale,this.camera,this.aircraftModelMount.visible);
    this.speedRibbons.update(state.speed, state.boosting || (gliding && !flow), dt, proximity * (flow ? 0.65 : 1), this.visualScale);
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
    const width = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    // Bound fill cost on CPU renderers. Keep native DOM resolution, view distance,
    // projection and geometry. High quality retains the uncapped city buffer.
    const softwarePixels = this.narrowEntrance || this.compactPort ? 640 * 360
      : this.quality.name === 'balanced' ? 800 * 450 : Infinity;
    const budget = this.softwareRasterizer ? Math.sqrt(softwarePixels / (width * height)) : Infinity;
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
    this.coast.dispose();
    this.atmosphere.dispose();
    this.mirrorSky.dispose();
    this.petals.dispose();
    this.propulsion.dispose();
    this.speedRibbons.dispose();
    this.world?.dispose();
    this.flock.dispose();
    this.journeyGate.dispose();
    this.renderer.dispose();
  }

  private setAircraftTransform(position: Vec3, attitude: Attitude, _boosting: boolean): void {
    this.aircraftMount.position.set(position.x, position.y, position.z);
    // Snap the shadow volume to a coarse grid and carry it across origin rebases.
    this.sun.target.position.copy(this.aircraftMount.position).multiplyScalar(1/8).round().multiplyScalar(8);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.atmosphere.sunDirection,480);
    this.aircraftEuler.set(attitude.pitch, attitude.yaw, attitude.roll, 'YXZ');
    this.aircraftMount.quaternion.setFromEuler(this.aircraftEuler);
  }

  private draw(now: number): void {
    if (this.skyline.status === 'visible') this.skyline.follow(this.camera.position);
    this.atmosphere.follow(this.camera,this.scene.fog?.color);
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
