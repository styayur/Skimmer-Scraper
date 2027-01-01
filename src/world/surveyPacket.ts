import type { TidalRepair } from '#v2w-mnemosyne/repair-tile';
import {patchTile} from './tidalPatch';
import {BufferGeometry,BufferAttribute} from 'three';
import {atlasTile,type Atlas} from '#v2w-mnemosyne/memory';
import {coastAtlas,isContinuum} from './continuum';
import {generateOutlook,type Tidal,type Coast} from './integration';
import {surveyNormals} from './surveyNormals';
import {packGeometry} from './packedGeometry';

export interface SurveyRequest {theme:Tidal|Coast;seed:number;x:number;z:number;atlas?:Atlas;repair?:TidalRepair}

export function surveyPacket({theme,seed,x,z,atlas,repair}:SurveyRequest) {
  const tile=repair ? patchTile(repair,x,z,true) : isContinuum(theme)?atlasTile(coastAtlas(theme,seed,atlas),x,z,true):generateOutlook(theme,seed,x,z);
  const geometry=new BufferGeometry()
    .setAttribute('position',new BufferAttribute(tile.positions,3))
    .setAttribute('color',new BufferAttribute(tile.colors,3));
  surveyNormals(geometry);
  return packGeometry(geometry);
}
