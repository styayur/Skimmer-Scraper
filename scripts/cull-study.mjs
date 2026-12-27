// Compute-only visibility study. No GPU result participates in collision.
import {chromium} from '@playwright/test';
import {createServer} from 'node:http';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const host=createServer((_,res)=>res.end('<!doctype html><title>culling study</title>'));
await new Promise(resolve=>host.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({channel:'chromium',args:['--use-angle=d3d11','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage();
  await page.goto('http://127.0.0.1:'+host.address().port);
  const report=await page.evaluate(async()=>{
    const adapter=await navigator.gpu?.requestAdapter();
    if(!adapter)return {status:'NOT_VERIFIED',reason:'No WebGPU adapter'};
    const device=await adapter.requestDevice();
    const nonce=8131, n=65536, steps=30;
    let state=nonce;
    const sample=()=>((state=Math.imul(1664525,state)+1013904223>>>0)>>>8)/16777216;
    const spheres=new Float32Array(4*n);
    // Integer inputs keep all plane comparisons exactly representable.
    for(let i=0;i<4*n;i+=4){
      spheres[i]=Math.floor(sample()*4096)-2048;
      spheres[i+1]=Math.floor(sample()*3072)-1536;
      spheres[i+2]=Math.floor(sample()*3072)-512;
      spheres[i+3]=Math.floor(sample()*20)+1;
    }
    const cpu=new Uint32Array(n);
    function reference(){
      for(let i=0;i<n;i++){
        const x=Math.abs(spheres[i*4]),y=Math.abs(spheres[i*4+1]),z=spheres[i*4+2],r=spheres[i*4+3];
        // radius*2 bounds all six plane norms. Conservative over-inclusion.
        cpu[i]=+(x<=z+2*r&&y<=z+2*r&&z+r>=1&&z-r<=1600);
      }
    }
    const input=device.createBuffer({size:n*16,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
    const output=device.createBuffer({size:n*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
    const read=device.createBuffer({size:n*4,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    try{
      device.queue.writeBuffer(input,0,spheres);
      const module=device.createShaderModule({code:`
        @group(0) @binding(0) var<storage,read> spheres: array<vec4f>;
        @group(0) @binding(1) var<storage,read_write> visible: array<u32>;
        @compute @workgroup_size(64)
        fn main(@builtin(global_invocation_id) gid: vec3u) {
          let s=spheres[gid.x];
          let d=s.z+2.0*s.w;
          let ok=abs(s.x)<=d && abs(s.y)<=d && s.z+s.w>=1.0 && s.z-s.w<=1600.0;
          visible[gid.x]=select(0u,1u,ok);
        }`});
      const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}});
      const layout=pipeline.getBindGroupLayout(0);
      const group=device.createBindGroup({layout,entries:[input,output].map((buffer,binding)=>({binding,resource:{buffer}}))});
      function dispatch(){
        const encoder=device.createCommandEncoder();
        const pass=encoder.beginComputePass();
        pass.setPipeline(pipeline);pass.setBindGroup(0,group);
        pass.dispatchWorkgroups(n/64);pass.end();
        encoder.copyBufferToBuffer(output,0,read,0,n*4);
        device.queue.submit([encoder.finish()]);
      }
      let mismatches=0;
      const cpuMs=[],roundTripMs=[];
      for(let i=-5;i<steps;i++){
        let t=performance.now();
        reference();
        if(i>=0)cpuMs.push(performance.now()-t);
        t=performance.now();
        dispatch();
        await read.mapAsync(GPUMapMode.READ);
        if(i>=0)roundTripMs.push(performance.now()-t);
        const result=new Uint32Array(read.getMappedRange());
        for(let j=0;j<n;j++)if(result[j]!==cpu[j])mismatches++;
        read.unmap();
      }
      const median=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
      const {vendor,architecture,description,isFallbackAdapter}=adapter.info;
      return {status:mismatches?'MISMATCH':'MATCH',adapter:{vendor,architecture,description,isFallbackAdapter},
        nonce,n,steps,visible:cpu.reduce((a,b)=>a+b),mismatches,bufferBytes:n*24,
        cpuMedianMs:median(cpuMs),roundTripMedianMs:median(roundTripMs),cpuMs,roundTripMs};
    }finally{input.destroy();output.destroy();read.destroy();device.destroy()}
  });
  const data={browser:browser.version(),context:'headless, fixed spheres, resident input, GPU dispatch and readback, no draw',...report};
  await writeFile(process.argv[2],JSON.stringify(data,null,2)+'\n');
  console.log(JSON.stringify({...data,cpuMs:undefined,roundTripMs:undefined}));
  assert.notEqual(data.status,'MISMATCH');
}finally{await browser.close();host.close()}
