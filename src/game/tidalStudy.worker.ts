import {studyTidalFlight} from '#v2w-tidal/study';
import {ChunkedWorldAdapter} from '#jielliuq-frontier/three';

// One flight per worker. The caller can cancel the entire geometry build on resume.
self.onmessage=({data}:MessageEvent<unknown>)=>{
  try {
    self.postMessage(studyTidalFlight(data,ChunkedWorldAdapter,{revise:true}));
  } catch {
    self.postMessage(null);
  }
};
