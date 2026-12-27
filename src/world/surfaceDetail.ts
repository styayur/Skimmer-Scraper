import type { MeshStandardMaterial } from 'three';

type Surface = 'celestial-archipelago'|'silk-expanse'|'luminous-subterra'|'forge'|'kinetic'|'dragon'|'limestone'|'bay'|'tidal'|'river'|'strata';
const patterns: Record<Surface,string> = {
  'silk-expanse': `
    float fold = sin(p.x*.57119866 + sin(p.z*.11423973)*1.9 + .04*p.y);
    float weave = cos(p.x*5.7119866 + fold*2.)*(1.-smoothstep(.06,.32,fwidth(p.x)));
    // Coral wefts run across the blue warp. Short glints in the actual
    // edging give speed and crossing direction without floating arrows.
    float transverse = smoothstep(.1,.5,diffuseColor.r-diffuseColor.b);
    float run = mix(p.z,p.x,transverse);
    float seam = smoothstep(.74,1.4,max(diffuseColor.g,diffuseColor.r));
    float stitches = smoothstep(.72,.95,cos(run*.57119866));
    totalEmissiveRadiance += diffuseColor.rgb * seam * (.25 + .8*stitches*closeDetail);
    float lane = sin(p.x*.11423973 + .7*cos(run*.05711987) + .4*fold);
    float fringe = 1.-smoothstep(.025,.06+fwidth(lane),abs(lane));
    float shuttle = .5+.5*cos(1.142397*run+4.*lane);
    vec3 dye = mix(vec3(.35,.31,.83),vec3(.33,.92,1.04),.5+.5*lane);
    diffuseColor.rgb *= mix(dye,vec3(1.),transverse+.36*(1.-transverse));
    diffuseColor.rgb *= 1. + closeDetail*(fold*.064 + weave*.034);
    totalEmissiveRadiance += closeDetail*fringe*mix(vec3(.17,.42,.94),vec3(1.,.59,.14),shuttle)*(.36+.64*shuttle);
    totalEmissiveRadiance += .11*diffuseColor.rgb + .045*vec3(.6,.7,1.)*fold*fold;`,
  'luminous-subterra': `
    float fault = p.y*.7 + 2.5*sin(p.z*.11423973) + sin(p.x*.28559933);
    float ore = pow(max(0.,sin(fault)),12.);
    float bright = smoothstep(.45,1.25,max(diffuseColor.b,diffuseColor.g));
    float amber = smoothstep(.65,1.45,diffuseColor.r) * (1.-smoothstep(.2,.6,diffuseColor.b));
    totalEmissiveRadiance += vec3(1.,.38,.07)*amber + vec3(.012,.018,.042)*smoothstep(80.,320.,p.y);
    diffuseColor.rgb *= .94 + .06*sin(fault*3.);
    float cavern = 1.-smoothstep(252.,328.,p.y);
    totalEmissiveRadiance += cavern*(diffuseColor.rgb*(.11 + .68*bright)
        + vec3(.021,.073,.092)*ore*closeDetail);
    float bedding=sin(.47*p.y+1.2*sin(.05711987*p.z)+.4*sin(.11423973*p.x));
    diffuseColor.rgb *= 1.+(1.-cavern)*.13*bedding*closeDetail;`,
  'celestial-archipelago': `
    float marble = sin(p.x*.856798 + 3.*sin(p.z*.1428 + p.y*.13));
    float block = abs(fract(p.z/5.5)-.5);
    float joint = 1.-smoothstep(.004,.008+fwidth(p.z)*.12,block);
    float orchard = smoothstep(0.,.25,diffuseColor.g-diffuseColor.r);
    float strata = .5 + .5*cos(p.y*.57 + marble*.38);
    diffuseColor.rgb *= mix(vec3(.81,.85,1.08),vec3(1.12,1.04,.91),smoothstep(20.,265.,p.y));
    diffuseColor.rgb *= 1.+closeDetail*(marble*.058-joint*.28+.09*strata*(1.-orchard));
    totalEmissiveRadiance += diffuseColor.rgb*.046;`,
  limestone: `
    vec2 tile = vec2(p.x / 3.2,p.z / 5.5);
    tile.x += .5*mod(floor(tile.y),2.);
    vec2 joint = abs(fract(tile)-.5);
    float mortar = smoothstep(.482,.496,max(joint.x,joint.y));
    float fret = 1.-smoothstep(.015,.035,abs(abs(p.x)-2.6));
    float key = 1.-smoothstep(.012,.035,abs(abs(fract(p.z/11.)-.5)+.16*abs(p.x)-.28));
    diffuseColor.rgb *= 1.-.21*closeDetail*(mortar+fret+key);
    totalEmissiveRadiance += closeDetail*(key+fret)*vec3(.29,.16,.045);`,
  bay: `
    float tier = floor(p.y / 6.);
    vec2 bay = floor(p.xz/4.);
    float lit = smoothstep(.77,.95,fract(sin(dot(bay,vec2(21.42,9.76))+tier*4.13)*492.87));
    totalEmissiveRadiance += vec3(.42,.23,.075)*lit*closeDetail;
    diffuseColor.rgb *= .86 + .12*sin(.26*p.y);`,
  tidal: `
    float amber = smoothstep(.10,.34,diffuseColor.r-diffuseColor.b);
    float line = abs(fract(p.z/11.+.5)-.5);
    float footprint = fwidth(p.z)/11.;
    float rib = (1.-smoothstep(.003,.011+footprint,line))*(1.-smoothstep(.025,.12,footprint));
    float patina = cos(p.y*.45+1.4*sin(p.z*.0571198664)+.0856798*p.x);
    diffuseColor.rgb *= 1.+closeDetail*(.055*patina-.15*rib);
    totalEmissiveRadiance += vec3(.012,.05,.052)*rib*closeDetail;
    totalEmissiveRadiance += vec3(.17,.082,.028)*amber*(.7+.3*cos(p.z*.57119866));`,
  river: `
    float bend = sin(.105*p.z + .03*p.x) + .5*cos(.055*p.z-.15*p.x);
    float eddy = sin(p.x*1.4+4.*bend + .28*p.y);
    float seam = pow(max(0.,cos(.61*p.z+eddy*2.+.24*p.y)),8.);
    diffuseColor.rgb *= 1.+.075*eddy*closeDetail;
    totalEmissiveRadiance += vec3(.027,.122,.11)*seam*closeDetail;`,
  strata: `
    float bed = .52*p.y + 1.2*sin(.06*p.z-.08*p.x);
    diffuseColor.rgb *= 1.+closeDetail*(.089*sin(bed)+.033*sin(bed*3.));
    totalEmissiveRadiance += vec3(.022,.048,.014)*smoothstep(.88,1.,cos(bed));`,
  kinetic: `
    float joint = abs(fract(p.z/5.)-.5);
    float tier = abs(fract(p.y/7.)-.5);
    float glass = smoothstep(.25,.6,diffuseColor.b-diffuseColor.r+.25);
    float pane = 1.-smoothstep(.035,.06+fwidth(p.y)*.1,tier);
    totalEmissiveRadiance += vec3(.16,.49,.56)*pane*glass*closeDetail;
    diffuseColor.rgb *= 1.-.23*closeDetail*(1.-smoothstep(.005,.012+fwidth(p.z)*.1,joint));`,
  forge: `
    float sediment = sin(1.4*p.y + sin(p.x*.2855993) + .9*cos(p.z*.1427996));
    float track = abs(fract(.2*p.z)-.5);
    diffuseColor.rgb *= .94+closeDetail*(.09*sediment-.18*(1.-smoothstep(.006,.014+.08*fwidth(p.z),track)));
    totalEmissiveRadiance += vec3(.1,.045,.015)*pow(max(0.,sediment),8.)*closeDetail;`,
  dragon: `
    float s = p.y*.33+1.7*sin(p.z*.1427996)+sin(p.x*.0856798);
    diffuseColor.rgb *= 1.+closeDetail*(sin(s)*.11+cos(s*3.)*.042);
    totalEmissiveRadiance += vec3(.026,.055,.038)*smoothstep(.4,.95,sin(s));`,
};

// Metre-space inlays stay attached to the local triangle soup through a
// floating-origin shift. Fade high frequencies before they alias at speed.
export function surfaceDetail(material:MeshStandardMaterial,kind:Surface) {
  material.customProgramCacheKey=()=>kind;
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vRelief;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vRelief = position;');
    shader.fragmentShader='varying vec3 vRelief;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      {
        vec3 p = vRelief;
        float closeDetail = 1.-smoothstep(45.,240.,length(vViewPosition));
        ${patterns[kind]}
      }`);
  };
  return material;
}
