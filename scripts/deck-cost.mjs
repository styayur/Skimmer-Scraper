import {createServer} from 'vite';
import {BoxGeometry,Matrix4,Vector3} from 'three';
import {writeFile} from 'node:fs/promises';
import {cpus} from 'node:os';

const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null}});
try{
  const {DynamicColliderRegistry}=await server.ssrLoadModule('/src/world/dynamicColliderRegistry.ts');
  const registry=new DynamicColliderRegistry();
  const p=new Vector3(),matrix=new Matrix4();
  registry.add('deck','tidal',new BoxGeometry(35,2,90),matrix,true);
  const rounds=20000;
  function run(path){
    const t=performance.now();
    for(let i=0;i<rounds;i++){
      p.set(120+Math.sin(i/120)*8,16+4*Math.sin(i/185),-224+22*Math.cos(i/147));
      matrix.makeTranslation(p);
      if(path==='full')registry.setTransform('deck',matrix,1/120);
      else registry.setTranslation('deck',p,1/120);
    }
    return (performance.now()-t)*1000/rounds;
  }
  const samples={full:[],translation:[]};
  for(let i=-4;i<20;i++)for(const name of i%2?['translation','full']:['full','translation']){
    const us=run(name);
    if(i>=0)samples[name].push(us);
  }
  const median=values=>{
    const a=[...values].sort((a,b)=>a-b);
    return (a[9]+a[10])/2;
  };
  const report={scope:'one pose and collider update, excludes queries, rendering and input',node:process.version,
    cpu:cpus()[0].model,rounds,unit:'microseconds',full:median(samples.full),translation:median(samples.translation),samples};
  await writeFile(process.argv[2],JSON.stringify(report,null,2)+'\n');
  console.log(report.full,report.translation);
  registry.dispose();
}finally{await server.close()}
