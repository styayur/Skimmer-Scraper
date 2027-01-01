import {DoubleSide, MeshStandardMaterial, Vector2} from 'three';

// The visual wind is in world metres per second. Integrating the two harmonics
// analytically avoids history and makes a seek to any recorded tick reversible.
export function tidalAir(seed:number,t:number,x:number,z:number) {
  const phase=(seed%997)*Math.PI*2/997;
  const a=.23*t+phase, b=.13*t-phase;
  const driftX=6*t+10*Math.sin(a),driftZ=-2*t+8*Math.cos(b);
  const front=(x-driftX)*.004+(z-driftZ)*.003+phase;
  const cover=.5+.32*Math.sin(front)+.18*Math.sin(front*1.7+b);
  return {t,driftX,driftZ,cover,windX:6+2.3*Math.cos(a),windZ:-2-1.04*Math.sin(b)};
}

export type TidalAir=ReturnType<typeof tidalAir>;

// The producer clips the wet polygons against the bed. Only the reflected
// light moves. Both waves are periodic at the 220 m tile boundary.
export function tidalWater(coast=false) {
  const material=new MeshStandardMaterial({color:0x267e85,roughness:.32,metalness:.22,side:DoubleSide,flatShading:true});
  const flow=new Vector2();
  material.customProgramCacheKey=()=> coast?'continuum-water-1':'tidal-water-1';
  material.onBeforeRender=(_renderer,scene)=>{
    const air=scene.userData.tidalAir as TidalAir|undefined;
    if(air&&coast)flow.set(air.driftX*.21%220,air.driftZ*.21%220);
    else if(air)flow.set(air.driftX*.21,air.driftZ*.21);
    else flow.set(0,0);
  };
  material.onBeforeCompile=shader=>{
    shader.uniforms.tidalDrift={value:flow};
    shader.vertexShader='varying vec2 tidalPosition;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n tidalPosition = position.xz;');
    shader.fragmentShader='varying vec2 tidalPosition; uniform vec2 tidalDrift;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      {
        vec2 q=(tidalPosition-tidalDrift)*.02855993321;
        float a=dot(q,vec2(3.,34.))+.8*sin(dot(q,vec2(7.,4.)));
        float b=dot(q,vec2(-8.,49.))+sin(3.*q.x+6.*q.y);
        float glint=smoothstep(1.26,1.95,sin(a)+sin(b));
        float fade=1.-smoothstep(.6,2.6,fwidth(b));
        diffuseColor.rgb*=.92+.08*sin(5.*q.x+2.*q.y);
        totalEmissiveRadiance+=vec3(.025,.085,.085)+glint*fade*vec3(.5,.52,.38);
        ${coast?`
        vec2 slope=vec2(.093*cos(a),.068*cos(b))*fade;
        vec3 eye=normalize(vViewPosition);
        float grazing=abs(dot(eye,normal));
        float fresnel=pow(max(0.,1.-grazing),4.);
        float crest=smoothstep(1.43,1.99,sin(a+.7)+sin(b+.4))*fade;
        diffuseColor.rgb*=.74+.26*(.5+.5*cos(dot(q,vec2(4.,3.))));
        totalEmissiveRadiance+=vec3(.17,.34,.39)*fresnel+vec3(.33,.52,.5)*crest;
        totalEmissiveRadiance+=vec3(.31,.18,.09)*pow(max(.0,1.-abs(grazing+slope.x+slope.y)),12.);
        `:''}
      }`);
  };
  return material;
}
