import { createHash } from 'node:crypto';
import { load } from 'cheerio';
import type { Card, Translation } from '../src/schema';
import { numbersPreserved } from '../src/lib/translation';
export const WIKI='https://anime-card-clash-official.fandom.com';
export const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const decode=(s:string)=>{try{return decodeURIComponent(s)}catch{return s}};
export const key=(s:string)=>decode(s).split('#')[0].replace(/_/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
export function clean(w:string):string{
 let s=w.replace(/<!--[^]*?-->/g,'').replace(/\[\[(?:File|Image):[^]*?\]\]/gi,'');
 for(let i=0;i<5;i++)s=s.replace(/\[\[([^\[\]]+)\]\]/g,(_,v:string)=>v.split('|').at(-1)!.replace(/_/g,' '));
 s=s.replace(/\[(https?:\/\/\S+)\s+([^\]]+)\]/g,'$2').replace(/'{2,5}/g,'').replace(/<br\s*\/?\s*>/gi,'\n').replace(/<\/(?:p|div|li|h\d)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/\{\{!\}\}/g,'|').replace(/\{\{[^{}]*\}\}/g,'').replace(/^[*#;:]+\s*/gm,'').replace(/^=+\s*(.*?)\s*=+$/gm,'$1');
 return load('<div>'+s+'</div>')('div').text().replace(/\u00a0/g,' ').replace(/[ \t]+/g,' ').replace(/\n[ \t]+/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}
/** Divide um modelo pelas barras verticais do nível principal, respeitando modelos aninhados e links da Wiki. */
export function templateFields(w:string):Record<string,string>{
 const start=w.search(/\{\{[^\n{}]*(?:Card Info|CardInfo)/i);if(start<0)return {};
 let depth=0,links=0,part='',parts:string[]=[];
 for(let i=start+2;i<w.length;i++){const pair=w.slice(i,i+2);if(pair==='{{'){depth++;part+=pair;i++;continue}if(pair==='}}'){if(depth===0){parts.push(part);break}depth--;part+=pair;i++;continue}if(pair==='[['){links++;part+=pair;i++;continue}if(pair===']]'){links=Math.max(0,links-1);part+=pair;i++;continue}if(w[i]==='|'&&depth===0&&links===0){parts.push(part);part=''}else part+=w[i]}
 return Object.fromEntries(parts.slice(1).map(p=>{const eq=p.indexOf('=');return eq<0?['',p]:[p.slice(0,eq).trim().toLowerCase(),p.slice(eq+1).trim()]}).filter(([k])=>k));
}
export interface IndexEntry{title:string;file:string;category:string;association:string|null;season:string|null}
export function parseIndex(w:string):{entries:IndexEntry[];categories:string[];unlinkedImages:string[]}{
 const entries:IndexEntry[]=[];const categories=new Set<string>();const unlinkedImages:string[]=[];let category='',association:string|null=null;let headers:string[]=[],column=0,readingHeaders=false;
 for(const line of w.split('\n')){
 const heading=line.match(/^(={2,4})\s*(.*?)\s*\1\s*$/);if(heading){const h=clean(heading[2]);if(heading[1].length===2){category=h;association=null;if(!['Overview','Types of Cards'].includes(h))categories.add(h)}if(heading[1].length===4)association=h}
 if(line.startsWith('{|')){headers=[];column=0;readingHeaders=false}if(line.startsWith('!')){if(!readingHeaders){headers=[];readingHeaders=true}headers.push(clean(line.slice(1)))}else if(readingHeaders&&/^\[\[/.test(line))headers[headers.length-1]+=' '+clean(line);if(line.startsWith('|-')){column=0;readingHeaders=false}
 for(const m of line.matchAll(/\[\[(?:File|Image):([^\]|]+)([^]*?)\]\]/gi)){
 if(!categories.has(category))continue;const link=m[2].match(/\|link=([^|\]]+)/i)?.[1];
 const header=headers.length===1?headers[0]:headers[column]||'';
 if(link&&/^Card[ _]index[ _]-/i.test(link)){entries.push({title:decode(link).split('#')[0].replace(/_/g,' ').trim(),file:m[1].replace(/_/g,' '),category,association:association||(!/Battle Pass Season/.test(header)&&header?header:null),season:/Battle Pass Season/.test(header)?header:null})}else unlinkedImages.push(m[1]);column++;
 }
 }
 return {entries,categories:[...categories],unlinkedImages};
}
export interface Page{pageid:number;title:string;ns?:number;missing?:string;revisions?:Array<{revid:number;timestamp:string;slots:{main:{'*':string}}}>;categories?:Array<{title:string}>}
export interface MemoryEntry{en:string;pt:string;reviewed:boolean;localizationReview?:boolean}
export type Memory=Record<string,MemoryEntry>;
export function translation(en:string,memory:Memory):Translation{
 const found=memory[hash(en)];const valid=found?.en===en&&found.reviewed&&numbersPreserved(en,found.pt);
 return {en,pt:found?.en===en?found.pt:null,status:en===''?'translated':valid?'translated':found?'review':'pending',sourceHash:hash(en)};
}
export function section(w:string,name:RegExp):string{
 const re=/^(={2,6})\s*(.*?)\s*\1\s*$/gm;const heads=[...w.matchAll(re)];
 for(let i=0;i<heads.length;i++){const h=heads[i];if(name.test(clean(h[2]))){let end=w.length;for(let k=i+1;k<heads.length;k++)if(heads[k][1].length<=h[1].length){end=heads[k].index!;break}return w.slice(h.index!+h[0].length,end).trim()}}
 return '';
}
const unknown=(s:string|undefined)=>!s||/^(?:N\/?A|None|Unknown|-)$/i.test(s.trim());
export function parseCard(page:Page,entries:IndexEntry[],memory:Memory,now:string):Card|null{
 if(page.ns!==undefined&&page.ns!==0||/^(?:Template|File|Category):/i.test(page.title))return null;
 const rev=page.revisions?.[0];if(!rev)return null;const w=rev.slots.main['*'];if(/^\s*#redirect/i.test(w))return null;
 const f=templateFields(w);if(!Object.keys(f).length)return null;
 const field=(k:string)=>clean(f[k]||'');const name=field('title1')||page.title.replace(/^Card index\s*-\s*/i,'');
 const categoryAliases:Record<string,string>={'Regular':'Regular Cards','Regular Card':'Regular Cards','Story Mode Boss Card':'Boss Cards','Card Pack Exclusive Card':'Pack-Specific Cards','Battlepass Exclusive Card':'Battle Pass Exclusive Cards','Character Quest Card':'Character Quests Cards','Tower Craftable Card':'Towers Craftable Cards','Infinite Tower Craftable Card':'Towers Craftable Cards','Raid Mode Craftable Card':'Raid Mode Boss Cards','Moon Cycle Card':'Moon Cycle Cards','Guild Boss Event Card':'Guild Boss Event Cards'};
 const categories=[...new Set([...entries.map(e=>e.category),...field('card_type').split(/,\s*|\n/).map(s=>categoryAliases[s.trim()]||s.trim())].filter(c=>c&&c!=='Attack Card'&&!(c==='Support Card'&&entries.some(e=>e.category==='Regular Support Cards'))))];
 const typeOriginal=field('card_category')||field('card_type');const type=/support/i.test(typeOriginal)?'support':/attack/i.test(typeOriginal)?'attack':'other';
 const abilityRaw=section(w,/^Abilit(?:y|ies)(?:\s.*)?$/i);let abilityText=clean(abilityRaw);
 const abilityNames=field('ability').split(/\n|\s*\/\s*/).filter(Boolean);let names=abilityNames.join(' / ');
 const lines=abilityText.split('\n');if(lines[0]&&(/:\s*$/.test(lines[0])||abilityNames.some(n=>key(n.replace(/:$/,''))===key(lines[0].replace(/:$/,''))))){names=lines.shift()!.replace(/\s*:\s*$/,'');abilityText=lines.join('\n').trim()}
 // Mantenha a seção inteira em um único bloco quando várias habilidades interagirem, preservando os subtítulos.
 const abilities=abilityText||names?[{name:translation(names||'Ability',memory),effect:translation(abilityText,memory),conditions:null,limitations:null}]:[];
 const stats:Card['stats']=[];
 for(const border of ['basic','gold','rainbow','secret']){const rarity=field(border+'_rarity')||(border==='basic'?field('card_rarity'):'');const raw=field(border+'_stats');if(unknown(rarity)&&unknown(raw))continue;stats.push({border:({basic:'Basic',gold:'Gold',rainbow:'Rainbow',secret:'Secret'} as Record<string,string>)[border],rarity:unknown(rarity)?null:rarity,health:raw.match(/HP\s*:\s*([\d,.]+[ \t]*[KMBTQ]?)/i)?.[1]?.trim()||null,damage:raw.match(/(?:DMG|ATK)\s*:\s*([\d,.]+[ \t]*[KMBTQ]?)/i)?.[1]?.trim()||null,raw:unknown(raw)?null:raw})}
 const obtainment=field('obtainment')||clean(section(w,/^Obtainment$/i));
 const packs=[...new Set([...entries.filter(e=>/Pack-Specific/.test(e.category)).map(e=>e.association),...obtainment.matchAll(/([A-Z][\w'-]*(?:\s+[A-Z][\w'-]*)*\s+Pack)\b/g)].map(v=>typeof v==='string'?v:Array.isArray(v)?v[1]:null).filter((v):v is string=>!!v))];
 const events=[...new Set([...entries.filter(e=>/Event/.test(e.category)).map(e=>e.category.replace(/ Cards$/,'')),...categories.filter(c=>/Event/.test(c)&&!/^Limited Event Card$|^Event Card$/.test(c)).map(c=>c.replace(/ Cards?$/,'')),...obtainment.matchAll(/((?:Halloween|Christmas|Anniversary|Cyberpunk|Demon Invasion)(?: Event)?(?: 20\d\d)?)/g)].map(v=>typeof v==='string'?v:Array.isArray(v)?v[1]:null).filter((v):v is string=>!!v))];
 const seasons:Card['seasons']=[...new Set([...entries.map(e=>e.season),...obtainment.matchAll(/(?:Battle\s*Pass\s*(?:Season)?\s*\d+|Season\s*\d+\s*Battle\s*Pass)/gi)].map(v=>typeof v==='string'?v:Array.isArray(v)?v[0]:null).filter((v):v is string=>!!v).map(v=>'Battle Pass Season '+v.match(/\d+/)?.[0]))].map(name=>({kind:'battle-pass',name}));
 const unavailable=entries.some(e=>e.category==='Unobtainable Cards');const lost=entries.some(e=>e.category==='Lost Banner Cards');
 let availability:Card['availability']=unavailable?'unobtainable':obtainment?/no special|without any|no requirement/i.test(obtainment)?'obtainable':'conditional':'unknown';
 if(unavailable&&lost)availability='conditional';
 if(!lost&&/^(?:Unrollable|Unobtainable)|no longer available/i.test(obtainment))availability='unobtainable';
 if(availability==='unobtainable'&&/rollable after obtain/i.test(obtainment)&&!/^Unrollable/i.test(obtainment))availability='conditional';
 const issues:string[]=[];if(!abilityText||/^N\s*\/?\s*A$/i.test(abilityText))issues.push('Efeito da habilidade não localizado na página.');if(!obtainment)issues.push('Método de obtenção ausente.');if(!stats.length)issues.push('Raridade e atributos não localizados.');if(type==='other')issues.push('Tipo da carta não identificado explicitamente.');if((w.match(/\[\[/g)||[]).length!==(w.match(/\]\]/g)||[]).length)issues.push('Marcação de links inconsistente na fonte; conteúdo preservado para revisão.');if(/doesn[’']?t exist in game/i.test(w))issues.push('A própria Wiki informa que esta é uma carta de meme que não existe no jogo.');
 const table=section(w,/^Card Rarity\s*\/\s*Stats$/i);const rows=table.split(/\|-\s*\n/).slice(1);
 for(const row of rows){const lines=row.split('\n').filter(l=>l.startsWith('|')).map(l=>clean(l.slice(1)));const b=stats.find(s=>s.border.toLowerCase()===lines[0]?.toLowerCase());const raw=clean(row);const dmg=raw.match(/DMG\s*:\s*([\d,.]+[ \t]*[KMBTQ]?)/i)?.[1]?.trim();const hp=raw.match(/HP\s*:\s*([\d,.]+[ \t]*[KMBTQ]?)/i)?.[1]?.trim();if(b?.damage&&dmg&&b.damage.toUpperCase()!==dmg.toUpperCase())issues.push(`Divergência na fonte (${b.border}): dano ${b.damage} na ficha e ${dmg} na tabela.`);if(b?.health&&hp&&b.health.toUpperCase()!==hp.toUpperCase())issues.push(`Divergência na fonte (${b.border}): vida ${b.health} na ficha e ${hp} na tabela.`);if(b?.rarity&&lines[1]&&lines[1]!==b.rarity)issues.push(`Divergência na fonte (${b.border}): raridade ${b.rarity} na ficha e ${lines[1]} na tabela.`)}
 const skins=field('available_card_skin');const variants:Card['variants']=unknown(skins)?[]:skins.split(/,|\n/).map(name=>({name:name.trim(),kind:'skin' as const,image:null})).filter(v=>!!v.name);
 const notes=field('recommend_card_usage')?`Recommended usage: ${field('recommend_card_usage')}`:'';
 const embeddedFile=f.image1?.match(/\[\[(?:File|Image):([^|\]]+)/i)?.[1];
 const originalFile=(embeddedFile||field('image1')||entries[0]?.file||'').split('#')[0].trim();const sourceHash=hash(w);
 const card:Card={id:`acc-${page.pageid}`,pageId:page.pageid,name,namePt:null,aliases:unknown(field('aka'))?[]:field('aka').split(/,|\n/).filter(Boolean),image:originalFile?{file:originalFile.replace(/^File:/i,'').replace(/_/g,' '),url:null,local:null,width:null,height:null,descriptionUrl:null,license:null,licenseUrl:null,author:null,offlineAllowed:false}:null,franchises:[],collections:[...new Set(entries.filter(e=>e.association&&!/Pack|Moon/.test(e.association)).map(e=>e.association!))],packs,categories,type,typeOriginal:typeOriginal||null,events,seasons,rarity:stats[0]?.rarity||null,chance:null,obtainment:translation(obtainment,memory),obtainmentTags:categories.filter(x=>!/^(Regular|Attack|Support) Card$/.test(x)),availability,availabilityEvidence:entries.length?entries.map(e=>e.category).join('; '):obtainment||null,stats,abilities,variants,notes:translation(notes,memory),sourceUrl:WIKI+'/wiki/'+encodeURIComponent(page.title.replace(/ /g,'_')),sourceRevision:rev.revid,sourceUpdatedAt:rev.timestamp,updatedAt:now,addedAt:now,sourceHash,validation:issues.length?'review':'incomplete',issues,translationStatus:'pending'};
 return card;
}
