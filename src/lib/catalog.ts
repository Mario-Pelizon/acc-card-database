import type { Card } from '../schema';
export const normalize=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export type Dimension='type'|'categories'|'franchises'|'collections'|'packs'|'events'|'seasons'|'rarity'|'availability'|'obtainmentTags';
export type Filters=Partial<Record<Dimension,string[]>>;
export type Sort='name-asc'|'name-desc'|'rarity-desc'|'rarity-asc'|'collection'|'newest';
export type Group='auto'|'none'|'franchises'|'collections'|'events'|'seasons'|'packs'|'moons'|'raids'|'towers'|'dungeons'|'worldboss'|'banners'|'categories';
export function values(c:Card,d:Dimension):string[]{if(d==='seasons')return c.seasons.map(s=>`${s.kind} · ${s.name}`);const v=c[d];return Array.isArray(v)?v:v?[v]:[]}
function distance(a:string,b:string){if(Math.abs(a.length-b.length)>2)return 3;let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=0;i<a.length;i++){const row=[i+1];for(let j=0;j<b.length;j++)row.push(Math.min(row[j]+1,prev[j+1]+1,prev[j]+(a[i]===b[j]?0:1)));prev=row}return prev[b.length]}
export function searchScore(c:Card,query:string):number{
 const q=normalize(query);if(!q)return 0;const names=[c.name,c.namePt||'',...c.aliases].map(normalize).filter(Boolean);
 if(names.includes(q))return 1000;if(names.some(n=>n.startsWith(q)))return 800;if(names.some(n=>n.includes(q)))return 600;
 const terms=q.split(' ');if(names.some(n=>terms.every(t=>n.includes(t))))return 500;
 if(q.length<4)return -1;
 if(names.some(n=>terms.every(t=>n.split(' ').some(w=>distance(t,w)<=(t.length>6?2:1)))))return 200;return -1;
}
export function matchesFilters(c:Card,filters:Filters,omit?:Dimension):boolean{return Object.entries(filters).every(([d,opts])=>d===omit||!opts?.length||opts.some(o=>values(c,d as Dimension).includes(o)))}
export function compareRarity(a:string|null,b:string|null){const parse=(s:string|null)=>s&&/^[\d, ]+$/.test(s)?BigInt(s.replace(/[, ]/g,'')):null;const x=parse(a),y=parse(b);return x===null?y===null?0:1:y===null?-1:x<y?-1:x>y?1:0}
export function selectCards(cards:Card[],query:string,filters:Filters,sort:Sort):Card[]{
 return cards.filter(c=>matchesFilters(c,filters)&&searchScore(c,query)>=0).sort((a,b)=>{if(query){const score=searchScore(b,query)-searchScore(a,query);if(score)return score}switch(sort){case'name-desc':return b.name.localeCompare(a.name);case'rarity-asc':return compareRarity(a.rarity,b.rarity);case'rarity-desc':return !a.rarity?1:!b.rarity?-1:-compareRarity(a.rarity,b.rarity);case'collection':return(a.collections[0]||'\uffff').localeCompare(b.collections[0]||'\uffff')||a.name.localeCompare(b.name);case'newest':return b.addedAt.localeCompare(a.addedAt)||a.name.localeCompare(b.name);default:return a.name.localeCompare(b.name)}});
}
export function groupCards(cards:Card[],group:Group):Array<[string,Card[]]>{if(group==='none')return[['Todas as cartas',cards]];const groups=new Map<string,Card[]>();for(const c of cards){for(const v of values(c,group as Dimension).length?values(c,group as Dimension):['Não informado'])groups.set(v,[...(groups.get(v)||[]),c])}return[...groups].sort(([a],[b])=>a.localeCompare(b))}
export function facetCounts(cards:Card[],query:string,filters:Filters,d:Dimension):Array<[string,number]>{const map=new Map<string,number>();for(const c of cards)if(matchesFilters(c,filters,d)&&searchScore(c,query)>=0)for(const v of values(c,d))map.set(v,(map.get(v)||0)+1);return[...map].sort(([a],[b])=>a.localeCompare(b))}
