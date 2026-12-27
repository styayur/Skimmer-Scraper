import {surveyPacket,type SurveyRequest} from './surveyPacket';

self.onmessage=({data}:MessageEvent<SurveyRequest>)=>{
  const packet=surveyPacket(data);
  const transfer=packet.attributes.map(a=>a.array.buffer as ArrayBuffer);
  if(packet.index)transfer.push(packet.index.buffer as ArrayBuffer);
  self.postMessage({...data,packet},{transfer});
};
