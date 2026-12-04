import type { Card } from '../schema';
import { values, type Dimension, type Filters, type Group } from './catalog';
import {moonOrder} from './moons';
export function contextualGroup(filters: Filters): Group {
  const cats=filters.categories||[];
  if(cats.length>1)return 'categories';
  const c=cats[0]||'';
  if(/Moon/.test(c))return 'moons';
  if(/World Boss/.test(c))return 'worldboss';
  if(/Raid/.test(c))return 'raids';
  if(/Dungeon/.test(c))return 'dungeons';
  if(/Tower/.test(c))return 'towers';
  if(/Banner/.test(c))return 'banners';
  if(/Battle.*Pass/i.test(c))return 'seasons';
  if(/Pack/.test(c))return 'packs';
  if(/^Boss Cards$|Story Mode|^Boss Card$/.test(c))return 'collections';
  if(/Event/.test(c))return 'events';
  for(const d of ['events','packs','seasons','franchises','collections'] as const)if(filters[d]?.length)return d;
  return 'none';
}
export function associations(c:Card,mode:Group):string[]{
  const method=c.obtainment.en.replace(/\s+/g,' ').trim();
  switch(mode){
    case 'moons':return method.match(/^Rollable during (.+? Moon)\.?$/i)?.slice(1)||[];
    case 'towers': {const name=method.match(/^(.+? Tower)(?: (?:1st Time Award|Reward|Part))/i)?.[1];return name?[name]:c.collections.filter(v=>/Tower/.test(v)&&v!=='Battle Towers');}
    case 'raids': {const name=method.match(/items in\s*(.+? Raid)(?: From|$)/i)?.[1];return name?[name]:c.collections.filter(v=>/Raid/.test(v)&&!v.includes('/ Domi'));}
    case 'dungeons':return c.collections;
    case 'worldboss': {const named=method.match(/\((Domi Voyage[^)]+)\)/)?.[1];return named?[named]:c.events.filter(v=>v!=='World Boss Event');}
    case 'banners':return [...new Set(method.match(/Lost Binder|Tower of Deity Binder/g)||[])];
    case 'auto':case 'none':return [];
    default:return values(c,mode as Dimension);
  }
}
export function albumGroups(cards:Card[],mode:Group):Array<[string,Card[]]>{
  const map=new Map<string,Map<string,Card>>();
  for(const c of cards){const names=[...new Set(associations(c,mode))];for(const name of names.length?names:['Não classificado']){if(!map.has(name))map.set(name,new Map());map.get(name)!.set(c.id,c)}}
  return [...map].map(([name,items])=>[name,[...items.values()]] as [string,Card[]]).sort(([a],[b])=>{if(a==='Não classificado')return 1;if(b==='Não classificado')return -1;if(mode==='moons'){const ai=moonOrder.indexOf(a),bi=moonOrder.indexOf(b);if(ai!==bi)return(ai<0?999:ai)-(bi<0?999:bi)}return a.localeCompare(b,'pt-BR',{numeric:true})});
}
export function classificationGaps(cards:Card[]):Card[]{return cards.filter(c=>c.categories.some(category=>{const mode=contextualGroup({categories:[category]});return mode!=='none'&&mode!=='categories'&&associations(c,mode).length===0}))}
