import {readTidalKey} from '#v2w-tidal/tidal';
import type {studyTidalFlight} from '#v2w-tidal/study';
import type {TidalRun} from './tidalRun';

export type RecordedFlight=ReturnType<TidalRun['diagnostic']>;
export type Study=ReturnType<typeof studyTidalFlight>;

// Only regenerate after an attributable contact. Never reuse unrelated query
// parameters, a URL from a file or the existing run's mutable game state.
export function tidalRevision(trace:RecordedFlight,result:Study){
  const {revision,trials,impactAudit}=result;
  const initial=trials[0],last=trials.at(-1);
  if('repair' in trace||!revision||trace.truncated||result.theme!==trace.theme||result.seed!==trace.seed||
     result.world!==trace.world||result.format!=='v2w-tidal-study/1'||
     revision.seed!==trace.seed||initial?.opening!==trace.opening||
     initial.status!=='HIT'||!initial.editable||initial.chord!=='attempted'||
     !trace.impacts.includes(initial.tick)||impactAudit.unresolved.length||
     impactAudit.reported!==trace.impacts.length||impactAudit.reproduced!==trace.impacts.length||
     last?.status!=='NO_CONTACT'||last.ticks!==trace.positions.length-1)return null;
  const recipe=readTidalKey(revision.theme);
  if(!recipe||recipe.theme!==trace.theme||recipe.opening<=trace.opening||
     recipe.opening!==last.opening||recipe.opening!==result.recommendation)return null;
  const params=new URLSearchParams({autostart:'1',gen:'4',theme:revision.theme,seed:String(trace.seed)});
  return {search:'?'+params.toString(),delta:recipe.opening-trace.opening,tick:initial.tick};
}
