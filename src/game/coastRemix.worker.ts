import { readAtlas } from '#v2w-mnemosyne/memory';
import { remixCoast } from './continuumRun';

// Each survey may solve a neighbouring freight route. Keep this one-shot
// calculation off the render thread and terminate it if the pilot resumes.
self.onmessage=({data}:MessageEvent<unknown>)=>{
  try{self.postMessage(remixCoast(readAtlas(data)).atlas)}
  catch{self.postMessage(null)}
};
