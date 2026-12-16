import * as THREE from 'three';
import { MIRROR_GROUND, type MirrorGroundPalette } from './mirrorSky';

export interface SkyAtmosphere {
  group: THREE.Group;
  sunDirection: THREE.Vector3;
  update(time: number): void;
  follow(camera: THREE.Camera): void;
  palette(top:number,mid:number,horizon:number):void;
  setSilk(value:boolean,cycle:number):void;
  setMirrorGround(palette: MirrorGroundPalette | null): void;
  dispose(): void;
}

export const createSkyAtmosphere = (): SkyAtmosphere => {
  const group = new THREE.Group();
  group.name = 'atmosphere';
  const sunDirection = new THREE.Vector3(-0.45, 0.24, -0.86).normalize();

  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uSilk: { value: false },
      uCycle: { value: 0 },
      uSunDirection: { value: sunDirection },
      uTop: { value: new THREE.Color(0x21152e) },
      uMid: { value: new THREE.Color(0x9f4f66) },
      uHorizon: { value: new THREE.Color(0xffb58f) },
      uSun: { value: new THREE.Color(0xffd0a1) },
      uMirrorGround: { value: false },
      uGroundProjection: { value: MIRROR_GROUND.height / MIRROR_GROUND.radius },
      uGroundLimit: { value: MIRROR_GROUND.height / Math.hypot(MIRROR_GROUND.height, MIRROR_GROUND.radius) },
      uGroundStone: { value: new THREE.Color() },
      uGroundHaze: { value: new THREE.Color() },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      precision highp float;
      uniform float uTime;
      uniform bool uSilk;
      uniform float uCycle;
      uniform vec3 uSunDirection;
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSun;
      uniform bool uMirrorGround;
      uniform float uGroundProjection;
      uniform float uGroundLimit;
      uniform vec3 uGroundStone;
      uniform vec3 uGroundHaze;
      varying vec3 vWorldPosition;

      void main() {
        vec3 direction = normalize(vWorldPosition - cameraPosition);
        float height = clamp(direction.y * 0.5 + 0.5, 0.0, 1.0);
        float horizonBand = smoothstep(0.34, 0.58, height);
        vec3 color = mix(uHorizon, uMid, smoothstep(0.42, 0.61, height));
        color = mix(color, uTop, smoothstep(0.56, 1.0, height));

        float sunCore = pow(max(dot(direction, uSunDirection), 0.0), 380.0);
        float sunGlow = pow(max(dot(direction, uSunDirection), 0.0), 18.0);
        vec3 haze = uSun * (sunGlow * 0.42 + sunCore * 2.8);
        float cloudBand = sin(direction.x * 11.0 + direction.z * 7.0 + uTime * 0.012) *
          sin(direction.z * 15.0 - direction.x * 4.0 - uTime * 0.008);
        cloudBand = smoothstep(0.52, 0.86, cloudBand) * smoothstep(0.44, 0.76, height) * (1.0 - height * 0.7);
        color += haze + vec3(cloudBand) * vec3(0.16, 0.075, 0.13);
        color = mix(color, uHorizon, (1.0 - horizonBand) * 0.1);
        if(uSilk){
          // A partial eclipse and luminous folds over the loom. Band phase
          // follows travel in metres, including floating-origin rebases.
          float az=atan(direction.x,-direction.z);
          float phase=uCycle;
          float fold=.145+.064*sin(az*5.+phase)+.038*sin(az*13.-phase*.48);
          float y=direction.y-fold;
          float tint=.5+.5*cos(az*6.+phase);
          float rays=.84+.16*cos(112.*az+sin(31.*az)*4.-phase);
          float veil=exp(-abs(y)*mix(39.,6.,smoothstep(-.04,.05,y)))*rays;
          color+=mix(vec3(.09,.31,.42),vec3(.36,.09,.22),tint)*veil;
          vec3 axis=normalize(vec3(.47,.28,-.97));
          float dist=length(direction-axis);
          float q=dist-.176;
          float halo=exp(-abs(q)*19.);
          color+=vec3(.54,.17,.081)*halo;
          float limb=1.-smoothstep(-.002,.002,q);
          float shadow=length(direction-normalize(axis+vec3(.048+.058*sin(phase),.032,0.)));
          vec3 night=mix(vec3(.072,.037,.16),vec3(.41,.16,.35),smoothstep(-.07,.13,direction.y-.16));
          vec3 sun=mix(vec3(.98,.31,.15),vec3(1.6,.95,.48),halo);
          color=mix(color,mix(night,sun,smoothstep(.165,.179,shadow)),limb)+vec3(.76,.49,.31)*exp(-abs(q)*380.);
          vec2 cell=vec2(az,direction.y)*115.;
          float spark=fract(sin(dot(floor(cell),vec2(41.,293.)))*21843.);
          color+=.65*step(.955,spark)*exp(-34.*length(fract(cell)-.5))*smoothstep(.04,.39,direction.y)*(1.-limb);
        }
        // Project an upward sightline onto the underside of the district plane.
        // Only the atmosphere pass draws the ground, so regular geometry still
        // occludes it through the existing scene depth.
        if (uMirrorGround && direction.y > uGroundLimit) {
          vec2 ground = direction.xz * (uGroundProjection / direction.y);
          float radius = length(ground);
          float air = smoothstep(0.22, 0.96, radius);
          vec2 grid = ground * 10.0;
          vec2 distanceToStreet = abs(fract(grid + 0.5) - 0.5);
          vec2 filtered = max(fwidth(grid), vec2(0.009));
          vec2 street = 1.0 - smoothstep(vec2(0.012), filtered + 0.023, distanceToStreet);
          vec3 surface = mix(uGroundStone, uGroundHaze, air);
          surface = mix(surface, uGroundHaze, max(street.x, street.y) * (1.0 - air) * 0.24);
          gl_FragColor = vec4(surface, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          float opacity = 0.96 * (1.0 - smoothstep(0.56, 0.99, radius));
          color = mix(color, gl_FragColor.rgb, opacity);
        }
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });

  const sky = new THREE.Mesh(new THREE.SphereGeometry(2100, 40, 24), skyMaterial);
  sky.frustumCulled = false;
  group.add(sky);

  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 128;
  cloudCanvas.height = 128;
  const ctx = cloudCanvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable.');
  const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(255, 225, 220, 0.7)');
  gradient.addColorStop(0.45, 'rgba(255, 181, 185, 0.28)');
  gradient.addColorStop(1, 'rgba(255, 181, 185, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const cloudTexture = new THREE.CanvasTexture(cloudCanvas);
  cloudTexture.colorSpace = THREE.SRGBColorSpace;

  const cloudPositions = new Float32Array(180 * 3);
  for (let index = 0; index < 180; index += 1) {
    const angle = (index / 180) * Math.PI * 2 + (index % 9) * 0.07;
    const radius = 420 + (index % 17) * 23;
    cloudPositions[index * 3] = Math.cos(angle) * radius;
    cloudPositions[index * 3 + 1] = 165 + (index % 11) * 5.7;
    cloudPositions[index * 3 + 2] = Math.sin(angle) * radius;
  }
  const cloudGeometry = new THREE.BufferGeometry();
  cloudGeometry.setAttribute('position', new THREE.BufferAttribute(cloudPositions, 3));
  const cloudMaterial = new THREE.PointsMaterial({
    color: 0xffd0c8,
    map: cloudTexture,
    size: 64,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.NormalBlending,
    sizeAttenuation: true,
    fog: true,
  });
  const cloudLayer = new THREE.Points(cloudGeometry, cloudMaterial);
  cloudLayer.name = 'low-cloud-bloom';
  group.add(cloudLayer);

  return {
    group,
    sunDirection,
    palette:(top,mid,horizon)=>{
      (skyMaterial.uniforms.uTop!.value as THREE.Color).setHex(top);
      (skyMaterial.uniforms.uMid!.value as THREE.Color).setHex(mid);
      (skyMaterial.uniforms.uHorizon!.value as THREE.Color).setHex(horizon);
    },
    setSilk:(value,cycle)=>{
      skyMaterial.uniforms.uSilk!.value=value;
      skyMaterial.uniforms.uCycle!.value=cycle;
    },
    setMirrorGround: (palette) => {
      skyMaterial.uniforms.uMirrorGround!.value = palette !== null;
      if (palette) {
        (skyMaterial.uniforms.uGroundStone!.value as THREE.Color).copy(palette.stone);
        (skyMaterial.uniforms.uGroundHaze!.value as THREE.Color).copy(palette.haze);
      }
    },
    follow: camera => sky.position.copy(camera.position),
    update: (time) => {
      skyMaterial.uniforms.uTime!.value = time;
      cloudLayer.rotation.y = time * 0.0018;
    },
    dispose: () => {
      sky.geometry.dispose();
      skyMaterial.dispose();
      cloudGeometry.dispose();
      cloudMaterial.dispose();
      cloudTexture.dispose();
    },
  };
};
