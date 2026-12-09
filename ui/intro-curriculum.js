import {introScenes as core} from './intro-film-scenes.js';
import {introArt as coreArt} from './intro-film-art.js';
import {physicalScenes,physicalArt} from './intro-physical.js';
import {colorScenes,colorArt} from './intro-colors.js';
import {tableScenes,tableArt} from './intro-table.js';
const tables=new Map(tableScenes.map(s=>[s.kind,s]));const colors=new Set(colorScenes.map(s=>s.kind));
// Introduce one example at a time. Do not interleave the two-colour exception with the six mono leaders.
const after={face:physicalScenes,'opening-life':[tables.get('table-map')],pay:[tables.get('table-pay')],attack:[tables.get('table-scan')],defend:[tables.get('table-defend')],goal:[...colorScenes,tables.get('table-test')]};
export const introScenes=core.flatMap(s=>[s,...(after[s.kind]||[])]);
export function introArt(k){return k==='physical-backs'?physicalArt(k):tables.has(k)?tableArt(k):colors.has(k)?colorArt(k):coreArt(k)}
