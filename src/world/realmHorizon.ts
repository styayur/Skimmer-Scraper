import {patchTile} from './tidalPatch';
import { atlasTile, type Atlas } from '#v2w-mnemosyne/memory';
import { coastAtlas,isContinuum } from './continuum';
import { generateOutlook, isTidal, isCoast, isStreamTheme, type Theme } from './integration';
import { BufferAttribute, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial } from 'three';
import type { Vec3 } from '../core/math';
import { landscape, terrainGrid, type Stratum } from './landscape';
import { CHUNK_SIZE as size, type WorldSettings } from './worldConfig';


import {surveyNormals} from './surveyNormals';
export {surveyNormals} from './surveyNormals';
import {TidalSurvey} from './tidalSurvey';
import {unpackGeometry} from './packedGeometry';

/** Ground ownership passes directly from a survey tile to its rendered
 * replacement. No depth bias, missing frame or double floor at handoff. */
export class RealmHorizon {
  readonly group = new Group();
  private readonly layers:Stratum[];
  private readonly divisions:number;
  private readonly radius:number;
  private readonly material=new MeshLambertMaterial({vertexColors:true,side:DoubleSide});
  private readonly tiles=new Map<string,Mesh>();
  private rim?:Mesh;
  private readonly ahead?:TidalSurvey;
  private readonly outlook?:Theme;
  private readonly seed:number;
  private readonly atlas?:Atlas;
  private readonly repair?:WorldSettings['repair'];
  private center='';
  constructor(settings:WorldSettings) {
    this.layers=landscape(settings);
    this.seed=settings.seed;
    this.repair=settings.repair;
    if(isContinuum(settings.theme))this.atlas=coastAtlas(settings.theme,this.seed,settings.atlas);
    // Long, unbroken crossings are legible from several kilometres up.
    this.radius=settings.theme==='silk-expanse'?11:settings.theme==='celestial-archipelago'?9:5;
    if(isStreamTheme(settings.theme))this.outlook=settings.theme;
    this.divisions=settings.theme==='worldforge'||settings.theme==='dragonspine'||settings.theme==='luminous-subterra'
      ?16:settings.theme==='silk-expanse'||settings.theme==='celestial-archipelago'?8:settings.config.terrainAmplitude?6:1;
    this.group.name='continuous-landscape';
    if((isTidal(settings.theme)||isCoast(settings.theme))&&this.layers.length===0)
      this.ahead=new TidalSurvey(settings.theme,this.seed,this.radius,undefined,this.atlas,this.repair);
  }
  private outskirts(cx:number,cz:number){
    // All four strips sample the same corners. A progressively wider spacing
    // perpendicular to the boundary keeps the inner edge one-to-one.
    const g=new BufferGeometry(),p:number[]=[],c:number[]=[],index:number[]=[];
    const span=this.radius*2+1;
    const n=span*this.divisions,half=size*span/2;
    for(const {height,low,high,datum,relief} of this.layers){
      let previous=-1;
      for(const distance of [0,28,72,140,240,380,580,840,1210,1850,2880,5300,12500,46000,250000,1e7]){
        const base=p.length/3;
        const r=half+distance;
        for(let side=0;side<4;side++)for(let i=0;i<n;i++){
          const a=2*r*i/n-r;
          const x=side===0?a:side===1?r:side===2?-a:-r;
          const z=side===0?-r:side===1?a:side===2?r:-a;
          const y=height(cx+x,cz+z);
          const t=Math.min(1,Math.max(0,(y-datum)/relief));
          p.push(x,y,z);
          c.push(low.r+(high.r-low.r)*t,low.g+(high.g-low.g)*t,low.b+(high.b-low.b)*t);
          if(previous>=0){
            const u=side*n+i,v=(u+1)%(4*n);
            index.push(previous+u,previous+v,base+u,base+u,previous+v,base+v);
          }
        }
        previous=base;
      }
    }
    g.setAttribute('position',new Float32BufferAttribute(p,3));
    g.setAttribute('color',new Float32BufferAttribute(c,3));
    g.setIndex(index);
    g.computeVertexNormals();
    const mesh=new Mesh(g,this.material);
    mesh.position.set(cx,0,cz);
    return mesh;
  }
  private survey(i:number,j:number,key:string){
    const packet=this.ahead?.take(key);
    if(packet)return unpackGeometry(packet);
    const base=this.outlook==='luminous-subterra' ? [] : this.layers;
    const grid=terrainGrid(base,i,j,this.divisions);
    const far=this.repair ? patchTile(this.repair,i,j,true) : this.atlas ? atlasTile(this.atlas,i,j,true) : this.outlook && generateOutlook(this.outlook,this.seed,i,j);
    const field=(name:'positions'|'colors')=>{
      const values=grid[name];
      if(!far)return new Float32BufferAttribute(values,3);
      if(!values.length)return new BufferAttribute(far[name],3);
      const data=new Float32Array(values.length+far[name].length);
      data.set(values);data.set(far[name],values.length);
      return new BufferAttribute(data,3);
    };
    const g=new BufferGeometry().setAttribute('position',field('positions')).setAttribute('color',field('colors'));
    surveyNormals(g);
    return g;
  }
  cover(p:Vec3, occupied:(key:string)=>boolean,velocity?:Vec3){
    const radius=this.radius;
    const x=Math.floor(p.x/size),z=Math.floor(p.z/size);
    if(this.center!==x+':'+z){
      this.center=x+':'+z;
      const keep=new Set<string>();
      for(let j=z-radius;j<=z+radius;j++)for(let i=x-radius;i<=x+radius;i++){
        const key=i+':'+j;
        keep.add(key);
        if(this.tiles.has(key))continue;
        const tile=new Mesh(this.survey(i,j,key),this.material);
        tile.position.set(i*size,0,j*size);
        tile.name='survey-'+key;
        this.tiles.set(key,tile);
        this.group.add(tile);
      }
      for(const [key,tile] of this.tiles)if(!keep.has(key)){
        tile.removeFromParent(); tile.geometry.dispose(); this.tiles.delete(key);
      }
      this.rim?.removeFromParent();
      this.rim?.geometry.dispose();
      this.rim=this.outskirts((x+.5)*size,(z+.5)*size);
      this.group.add(this.rim);
    }
    if(velocity)this.ahead?.anticipate(p,velocity);
    for(const [key,tile] of this.tiles)tile.visible=!occupied(key);
  }
  swap(key:string,occupied:boolean){
    const tile=this.tiles.get(key);
    if(tile)tile.visible=!occupied;
  }
  shiftOrigin(p:Vec3){this.group.position.set(-p.x,-p.y,-p.z);}
  dispose(){
    this.ahead?.dispose();
    for(const tile of this.tiles.values())tile.geometry.dispose();
    this.tiles.clear();
    this.rim?.geometry.dispose();
    this.material.dispose();
    this.group.clear();
  }
}
