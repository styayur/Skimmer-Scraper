import {studyTidalFlight as studyPatch} from '#v2w-mnemosyne/study';
import {studyTidalFlight} from '#v2w-tidal/study';
import {ChunkedWorldAdapter} from '#jielliuq-frontier/three';

// One flight per worker. The caller can cancel the entire geometry build on resume.
self.onmessage=({data}:MessageEvent<unknown>)=>{
  try {
    const revised=data && typeof data==='object' && ('repair' in data || ('format' in data && data.format==='v2w-tidal-flight/2'));
    self.postMessage(revised ? studyPatch(data,ChunkedWorldAdapter) : studyTidalFlight(data,ChunkedWorldAdapter,{revise:true}));
  } catch {
    self.postMessage(null);
  }
};
