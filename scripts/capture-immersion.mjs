import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
const base=process.argv[2]??'http://127.0.0.1:5188/';
const browser=await chromium.launch({channel:'chromium',args:['--use-angle=d3d11','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1080,height:600}});
page.on('pageerror',e=>console.error(e));
page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,500))});
const save=(name,url)=>writeFile('public/previews/'+name+'.jpg',Buffer.from(url.split(',')[1],'base64'));
try {
  // Render the same flight geometry in a three-quarter hangar view.
  await page.goto(base+'?gen=4&seed=334458');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready);
  for(const id of ['procedural','kite-w','kite-s']){
    const frame=await page.evaluate(async id=>{
      const {createProceduralAircraft}=await import('/src/render/proceduralAircraft.ts');
      const T=await import('/node_modules/three/build/three.module.js');
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(28,2,.1,100);
      const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
      renderer.setSize(640,320);
      const plane=createProceduralAircraft(id);
      scene.add(plane.group,new T.HemisphereLight(0xd4faff,0x9180af,2.3));
      for(const [x,y,z,c] of [[-1,2,-1,0xffecd0],[1,1,2,0x81f2ff]]){
        const light=new T.DirectionalLight(c,3.4);light.position.set(x,y,z);scene.add(light);
      }
      const size=new T.Box3().setFromObject(plane.group).getSize(new T.Vector3());
      camera.position.set(1,.82,-.73).normalize().multiplyScalar(Math.max(size.x,size.z)*1.69);
      camera.lookAt(0,0,0);
      renderer.render(scene,camera);
      const canvas=document.createElement('canvas');canvas.width=640;canvas.height=320;
      const ctx=canvas.getContext('2d');
      const g=ctx.createRadialGradient(300,170,10,320,130,330);
      g.addColorStop(0,'#406876');g.addColorStop(1,'#192337');
      ctx.fillStyle=g;ctx.fillRect(0,0,640,320);
      ctx.drawImage(renderer.domElement,0,0);
      plane.dispose();renderer.dispose();
      return canvas.toDataURL('image/jpeg',.94);
    },id);
    await save(id,frame);
  }
  const scenes=[
    ['silk-expanse',112,127,187,-.12,.03],
    ['luminous-subterra',112,131,188,-.15,.1],
    ['celestial-archipelago',112,136,187,-.19,-.14],
    ['city',0,136,86,-.13,.31],
    ['kinetic-city',114,99,194,-.08,0],
    ['worldforge',18,73,97,-.23,-.23],
    ['dragonspine',0,-83,106,-.08,.08],
    ['vertical-core',0,57,196,-.1,.1],
    ['verdant-abyss',0,155,461,-.1,0],
  ];
  for(const [id,x,y,z,pitch,yaw] of scenes){
    const district=id==='vertical-core'||id==='verdant-abyss';
    await page.goto(base+'?seed=334458&gen=4&autostart=1&'+(district?'visual=mesh&district=':'spans=1&theme=')+id);
    await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running',null,{timeout:60000});
    await page.evaluate(async ([x,y,z,pitch,yaw])=>{
      const game=window.__SKIMMER_SCRAPER__;
      game.pause();
      game.setCameraMode('cockpit');
      await game.setPose({x,y,z},{pitch,yaw,roll:0});
    },[x,y,z,pitch,yaw]);
    await page.waitForTimeout(1500);
    const frame=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
      const canvas=document.createElement('canvas');canvas.width=880;canvas.height=352;
      const source=document.getElementById('game-canvas');
      const h=source.width*.4;
      canvas.getContext('2d').drawImage(source,0,(source.height-h)/2,source.width,h,0,0,880,352);
      resolve(canvas.toDataURL('image/jpeg',.9));
    })));
    await save(id,frame);
    console.log(id,frame.length);
  }
} finally {await browser.close()}
