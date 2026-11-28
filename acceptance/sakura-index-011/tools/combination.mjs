// Extend the existing same-scene observer on the hosted runner only.
import assert from 'node:assert/strict';
import {readFileSync, appendFileSync} from 'node:fs';
const tools = new URL('./', import.meta.url);
let observer = readFileSync(new URL('probe.txt', tools), 'utf8');
function swap(from, to) {
  assert.equal(observer.split(from).length, 2, 'observer anchor: '+from);
  observer = observer.replace(from, () => to);
}
observer = "import { OutputPass as OriginalOutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';\n" + observer;
swap('const costs=new Map();', `const costs=new Map();
  const passes=game.composer.passes, last=passes.length-1, combinedPass=passes[last];
  if(!(combinedPass instanceof OriginalOutputPass) || combinedPass.constructor===OriginalOutputPass)
    throw Error('Expected Kepler terminal pass at end of composer');
  const originalPass=new OriginalOutputPass();`);
swap('const apply=mode=>{for(const pair of rows)pair.object.geometry=pair[mode];};', `const apply=mode=>{
    passes[last]=mode==='baseline'?originalPass:combinedPass;
    for(const pair of rows)pair.object.geometry=pair[mode==='indexed'?'indexed':'baseline'];
  };`);
swap("for(const mode of ['baseline','indexed']){", "for(const mode of ['baseline','kepler','indexed']){");
swap('const order=[', `const keplerDiff=differences(buffers.baseline,buffers.kepler);
      if(keplerDiff.pixels)throw Error('Kepler changed the framebuffer '+JSON.stringify(keplerDiff));
      const order=[`);
swap('checkedWords,pixelDiff,repeatDiff,', 'checkedWords,pixelDiff,repeatDiff,keplerDiff,');
swap('hashes:{baseline:', 'hashes:{kepler:await sha(buffers.kepler),baseline:');
swap("dispose(){apply('indexed');", "dispose(){apply('indexed');originalPass.dispose();");
appendFileSync('candidate/src/main.ts','\n'+observer);
