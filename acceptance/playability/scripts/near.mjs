// From the game checkout, use an already built, unmodified dist directory.
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const req=createRequire(resolve('package.json'));
const {chromium}=req('@playwright/test'),{preview}=req('vite');
const [dist,out,kind='survey',secs='330',...subset]=process.argv.slice(2);
const themes=['celestial-archipelago','silk-expanse','luminous-subterra'];
const seeds=Object.fromEntries(themes.map(id=>[id,([0,3]).map(count=>createHash('sha256').update('Morphogenesis III | '+kind+' | '+id+' | '+count).digest().readUInt32BE(0))]));
if(kind.startsWith('seal')){console.log(JSON.stringify(seeds));process.exit()}
const build=JSON.parse(await readFile(join(dist,'build-info.json')));
await mkdir(out,{recursive:true});
const server=await preview({build:{outDir:resolve(dist)},preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
try{
 for(const id of subset.length?subset:themes)for (const count of kind.startsWith('hold')?[0,3]:[3]){
  const seed=kind.startsWith('hold')?seeds[id][count?1:0]:507816;
  const page=await browser.newPage({viewport:{width:1152,height:648},locale:'zh-CN'});
  const data={build,browser:browser.version(),kind,seed,id,count,errors:[],rows:[]};
  const save=()=>writeFile(join(out,id+'-'+count+'.json'),JSON.stringify(data));
  page.on('pageerror',e=>data.errors.push(e.message));
  await page.addInitScript(count=>{
    localStorage.setItem('skimmer-scraper.rules.v3',JSON.stringify({mode:'free'}));
    localStorage.setItem('skimmer-scraper.companions.v3',JSON.stringify({count,formation:'wedge'}));
  },count);
  await page.goto(server.resolvedUrls.local[0]+'?debug=1&manualClock&theme='+id+'&gen=4&seed='+seed);
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running',null,{timeout:60000});
  data.gpu=await page.evaluate(()=>{const g=document.getElementById('game-canvas').getContext('webgl2');return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)});
  for(let j=0;j<Number(secs)*4;j+=40){
    const rows=await page.evaluate(async ({start,n,count,kind,id,old})=>{
      const g=window.__SKIMMER_SCRAPER__,res=[];
      const clip=(a,lim=1)=>Math.max(-lim,Math.min(lim,a));
      const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
      let s=g.snapshot();
      for(let i=start;i<start+n;i++){
        const t=i/4, leg=Math.floor(t/40), a=s.attitude,p=s.position;
        let key=false,input;
        if(kind==='panel'){
          const sign=id==='silk-expanse'?-1:1;
          key=i===0||i===56||((i===10||i===72)&&s.glide.phase!=='FLIGHT');
          input={yaw:sign*(i>=12&&i<22?-.43:i>=30&&i<44?.49:i>=57&&i<64?-.32:0),
            pitch:i>=14&&i<18?.45:i>=32&&i<38?-.4:i>=49&&i<54?.4:0,roll:0,boost:i>=20&&i<60};
        }else{
          // Maintain a commanded azimuth and height. No terrain queries
          // participate in path selection. Holdouts use two oblique headings.
          const bias=kind.startsWith('hold')?(count?-.81:1.17):0;
          const course=bias+[.12,-1.44,.73,-2.25,1.4,-.35,-1.56,2.65,.4][leg%9]+.12*Math.sin(.27*t);
          const y=id==='luminous-subterra'?120+44*Math.sin(.22*t):id==='silk-expanse'?103+89*Math.sin(t*.163):135+115*Math.sin(.175*t);
          const targetPitch=clip((y-p.y)/96,.47);
          input={yaw:t<3?0:clip(wrap(course-a.yaw)*2.1,.84),pitch:t<3?0:clip((targetPitch-a.pitch)*1.84,.8),roll:0,boost:(i%100)<48};
          // One opportunity every 14 s. Same flight policy as the survey.
          // Arm on the first close pass; never feed terrain data into steering.
          const slot=i%56;
          if(slot===0)window.closeAt=null;
          if(window.closeAt===null && slot<=40 && s.glide.phase==='FLIGHT' &&
             (i===0 || (s.surfaceDistance!=null && s.surfaceDistance<=18))){
            window.closeAt=i;key=true;
          }else if(window.closeAt!=null && i===window.closeAt+15 && window.lastRequest){
            key=true;
          }
        }
        const before=s.glide.phase;
        if(key){
          const latched=!!window.lastRequest;
          input.surface=latched?'release':'capture';
          window.lastRequest=!latched;
        }
        const requested=input.surface??null; s=await g.advance(.25,{input}); if(!old && s.glide.phase==='FLIGHT') window.lastRequest=false;
        if(s.mode!=='running'||s.companions.length!==count)throw Error('wrong mode/team '+s.mode+' '+s.companions.length);
        const c=s.chunkStates.find(c=>c.x===Math.floor(s.position.x/220)&&c.z===Math.floor(s.position.z/220));
        res.push({t:s.runTime,p:s.position,v:s.speed,a:s.attitude,input,key,before,requested,d:s.surfaceDistance,phase:s.glide.phase,normal:s.glide.normal,logical:s.glide.logicalSurfaceId,
         contact:g.glideSurface(s.position,12)?.contact?.logicalSurfaceId,impacts:s.shieldImpacts,buffer:s.buffering,
         wings:s.companions.map(w=>({i:w.impacts,p:w.position,task:w.task,gap:Math.hypot(s.position.x-w.position.x,s.position.z-w.position.z,s.position.y-w.position.y),active:w.deployed&&!w.uncovered})),
         stats:i%8===0?{bvh:s.streaming.bvhCount,chunks:s.streaming.loadedChunks,geo:s.render.geometries,tex:s.render.textures,retired:s.streaming.retiredTotal,layouts:s.chunkStates.filter(c=>c.state==='ACTIVE').map(c=>[c.key,c.layout]),here:c?.layout}:undefined});
      }
      return res;
    },{start:j,n:Math.min(40,Number(secs)*4-j),count,kind,id,old:build.version.endsWith('rc.1')});
    data.rows.push(...rows);
    if(j%120===0){await save();await page.screenshot({path:join(out,id+'-'+count+'-at-'+Math.round(rows.at(-1).t)+'.jpg')})}
  }
  await save();const r=data.rows.at(-1);
  console.log(id,count,seed,r.t,r.impacts,r.wings.map(w=>[w.i,Math.round(w.gap)]),data.rows.filter(s=>s.phase==='GLIDING').length);
  await page.close();
 }
}finally{await browser.close();await new Promise(done=>server.httpServer.close(done))}
