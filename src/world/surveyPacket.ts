import {BufferGeometry,BufferAttribute} from 'three';
import {generateOutlook,type Tidal,type Cosmos} from './integration';
import {surveyNormals} from './surveyNormals';
import {packGeometry} from './packedGeometry';

export interface SurveyRequest {theme:Tidal|Cosmos;seed:number;x:number;z:number}

export function surveyPacket({theme,seed,x,z}:SurveyRequest) {
  const tile=generateOutlook(theme,seed,x,z);
  const geometry=new BufferGeometry()
    .setAttribute('position',new BufferAttribute(tile.positions,3))
    .setAttribute('color',new BufferAttribute(tile.colors,3));
  surveyNormals(geometry);
  return packGeometry(geometry);
}
