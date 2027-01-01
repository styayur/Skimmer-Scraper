import {fitTidalSamples} from './tidalSamples';

// File reads, parsing, mesh generation and BVH queries stay off the game thread.
self.onmessage=async({data}:MessageEvent<{files:File[];margin:number|'preserve'}>)=>{
  try{
    const {files,margin}=data;
    if(files.length<2||files.length>6||files.some(f=>f.size>3_000_000))throw Error('File limit');
    const rows=[];
    for(const file of files)rows.push(JSON.parse(await file.text()));
    self.postMessage(fitTidalSamples(rows,margin));
  }catch{self.postMessage('invalid')}
};
