import * as THREE from 'three';
import { MIRROR_GROUND, type MirrorGroundPalette } from './mirrorSky';

export interface SkyAtmosphere {
  group: THREE.Group;
  sunDirection: THREE.Vector3;
  update(time: number): void;
  follow(camera: THREE.Camera, ground?: THREE.Color): void;
  palette(top:number,mid:number,horizon:number):void;
  setNight(amount:number):void;
  setSilk(value:boolean,cycle:number):void;
  setClouds(x:number,z:number,cover:number,active:boolean):void;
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
      uNight: {value:0},
      uSilk: { value: false },
      uCycle: { value: 0 },
      uSunDirection: { value: sunDirection },
      uClouds: { value: new THREE.Vector4() },
      uTop: { value: new THREE.Color(0x21152e) },
      uMid: { value: new THREE.Color(0x9f4f66) },
      uGroundLight: { value: new THREE.Color(0x6f4152) },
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
        // Infinity, independent of sphere tessellation or camera altitude.
        gl_Position.z = gl_Position.w;
      }
    `,
    fragmentShader: `
      precision highp float;
      uniform float uTime;
      uniform float uNight;
      uniform bool uSilk;
      uniform vec4 uClouds;
      uniform float uCycle;
      uniform vec3 uSunDirection;
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uGroundLight;
      uniform vec3 uHorizon;
      uniform vec3 uSun;
      uniform bool uMirrorGround;
      uniform float uGroundProjection;
      uniform float uGroundLimit;
      uniform vec3 uGroundStone;
      uniform vec3 uGroundHaze;
      varying vec3 vWorldPosition;

      float cloudCell(vec2 p){
        vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float vapour(vec2 p){
        vec2 a=floor(p),b=fract(p);
        b=b*b*(3.-2.*b);
        return mix(mix(cloudCell(a),cloudCell(a+vec2(1,0)),b.x),
                   mix(cloudCell(a+vec2(0,1)),cloudCell(a+vec2(1)),b.x),b.y);
      }
      void main() {
        vec3 direction = normalize(vWorldPosition - cameraPosition);
        float height = clamp(direction.y * 0.5 + 0.5, 0.0, 1.0);
        float horizonBand = smoothstep(0.34, 0.58, height);
        vec3 color = mix(uHorizon, uMid, smoothstep(0.42, 0.61, height));
        color = mix(color, uTop, smoothstep(0.56, 1.0, height));

        float sunCore = pow(max(dot(direction, uSunDirection), 0.0), 380.0);
        float sunGlow = pow(max(dot(direction, uSunDirection), 0.0), 18.0);
        vec3 haze = uSun * (sunGlow * 0.42 + sunCore * 2.8);
        if(uNight>.001){
          vec2 polar=vec2(atan(direction.x,-direction.z),asin(clamp(direction.y,-1.,1.)))*94.;
          vec2 delta=fract(polar)-.5;
          float speck=smoothstep(.95,1.,cloudCell(floor(polar)))*exp(-38.*dot(delta,delta));
          color+=uNight*speck*smoothstep(.1,.4,direction.y)*vec3(.79,.92,1.);
          haze=mix(haze,vec3(.46,.67,1.)*(sunGlow*.065+sunCore*.16+smoothstep(.99938,.99959,dot(direction,uSunDirection))),uNight);
        }
        color += haze;
        color = mix(color, uHorizon, (1.0 - horizonBand) * 0.1);
        if(uClouds.w>.5 && direction.y>.015){
          // Two sheared strata, projected onto a plane in absolute coordinates.
          vec2 u=uClouds.xy+direction.xz*(.91/max(.037,direction.y));
          vec2 st=vec2(u.x*.83+u.y*.25,u.y*2.);
          float h=vapour(st)*.65+vapour(st*2.61)*.25+vapour(st*6.71)*.1;
          float front=h+.24*uClouds.z;
          float cover=smoothstep(.51,.665,front)*smoothstep(.015,.089,direction.y);
          float rim=1.-smoothstep(.55,.73,front);
          vec3 cloud=mix(uMid*.86+uTop*.26,uHorizon*1.17,rim*.78+.14);
          color=mix(color,cloud+.65*haze,cover*(.42+.23*uClouds.z));
        }
        if(uSilk){
          // A partial eclipse and luminous folds over the loom. Band phase
          // follows travel in metres, including floating-origin rebases.
          float az=atan(direction.x,-direction.z);
          float phase=uCycle + uTime * .000018;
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
        // Continue the terrain's ambient colour below the astronomical
        // horizon even when a downward ray extends past the far plane.
        color = mix(uGroundLight, color, smoothstep(-.018,.095,direction.y));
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
  sky.renderOrder = -1000;
  group.add(sky);

  return {
    group,
    sunDirection,
    palette:(top,mid,horizon)=>{
      (skyMaterial.uniforms.uTop!.value as THREE.Color).setHex(top);
      (skyMaterial.uniforms.uMid!.value as THREE.Color).setHex(mid);
      (skyMaterial.uniforms.uHorizon!.value as THREE.Color).setHex(horizon);
    },
    setClouds:(x,z,cover,active)=>{
      (skyMaterial.uniforms.uClouds!.value as THREE.Vector4).set(x,z,cover,active?1:0);
    },
    setNight:amount=>{skyMaterial.uniforms.uNight!.value=amount},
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
    follow(camera,ground) {
      sky.position.copy(camera.position);
      if(ground)skyMaterial.uniforms.uGroundLight!.value.copy(ground);
    },
    update: (time) => {
      skyMaterial.uniforms.uTime!.value = time;
    },
    dispose: () => {
      sky.geometry.dispose();
      skyMaterial.dispose();
    },
  };
};
