import {writeFile} from 'node:fs/promises';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {createProceduralAircraft} from '../src/render/proceduralAircraft.ts';

// Node 24 supplies Blob, but GLTFExporter also expects the FileReader completion event.
globalThis.FileReader=class {
  async readAsArrayBuffer(blob) {
    this.result=await blob.arrayBuffer();
    this.onloadend();
  }
};
for(const id of ['kite-w','kite-s']){
  const aircraft=createProceduralAircraft(id);
  const bytes=await new GLTFExporter().parseAsync(aircraft.group,{binary:true});
  await writeFile('public/aircraft/'+id+'.glb',new Uint8Array(bytes));
  aircraft.dispose();
}