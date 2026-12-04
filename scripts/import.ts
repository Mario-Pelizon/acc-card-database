import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSchema, type Database, type Card } from '../src/schema';
import { key,hash,parseIndex,parseCard,translation,WIKI,type Page,type Memory } from './parser';
import { readJson,writeJson,commitDatabase } from './storage';
import { makeReport } from './report';
import {applyManualCard} from '../src/lib/manual';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const CACHE=path.join(ROOT,'data/cache');const DB=path.join(ROOT,'public/data/cards.json');
interface APIResult {query?:{allpages?:Array<{pageid:number;title:string}>;allcategories?:Array<{'*':string}>;pages?:Record<string,Page&{imageinfo?:Array<Record<string,unknown>>}>};continue?:Record<string,string>;error?:{code:string;info:string}}
let lastRequest=0;let sessionSince=0;
export async function api(params:Record<string,string>,options:{offline?:boolean;refresh?:boolean}={}):Promise<APIResult>{
 const query={...params,format:'json',maxlag:'5'};const file=path.join(CACHE,hash(JSON.stringify(query))+'.json');const cached=await readJson<{at:string;data:APIResult}|null>(file,null);
 if(cached&&(options.offline||!options.refresh&&Date.now()-Date.parse(cached.at)<24*60*60*1000||options.refresh&&sessionSince>0&&Date.parse(cached.at)>=sessionSince))return cached.data;
 if(options.offline)throw new Error('Requisição não disponível no cache: '+JSON.stringify(params));
 for(let attempt=0;attempt<3;attempt++){
 await new Promise(r=>setTimeout(r,Math.max(0,850-(Date.now()-lastRequest))));lastRequest=Date.now();
 let r:Response;try{r=await fetch(WIKI+'/api.php?'+new URLSearchParams(query),{signal:AbortSignal.timeout(30000),headers:{'User-Agent':'ACCLocalEncyclopedia/1.0 (local educational wiki reader)'}})}catch(e){if(attempt<2){await new Promise(r=>setTimeout(r,1500*(attempt+1)));continue}throw e}
 if([403,401].includes(r.status))throw new Error(`HTTP ${r.status}: acesso bloqueado. Importação interrompida sem contornar o bloqueio.`);
 if(!r.ok){if((r.status===429||r.status>=500)&&attempt<2){const retry=Number(r.headers.get('retry-after'));if(Number.isFinite(retry)&&retry>60)throw new Error('A fonte solicitou espera superior a 60 segundos; tente atualizar mais tarde.');await new Promise(r=>setTimeout(r,Math.max(2000*(attempt+1),(retry||0)*1000)));continue}throw new Error('HTTP '+r.status)}
 const j=await r.json() as APIResult;if(j.error){if(j.error.code==='maxlag'&&attempt<2){await new Promise(r=>setTimeout(r,3000));continue}throw new Error(j.error.code+': '+j.error.info)}
 await writeJson(file,{at:new Date().toISOString(),data:j});return j;
 }throw new Error('Limite de tentativas atingido');
}
export function mergeCards(next:Card[],previous:Card[]):{cards:Card[];added:number;changed:number;retained:number}{
 const old=new Map(previous.map(c=>[c.id,c]));let added=0,changed=0;
 const cards=next.map(c=>{const p=old.get(c.id)||[...old.values()].find(p=>p.id.startsWith('acc-index-')&&key(p.name)===key(c.name));if(!p)added++;else{old.delete(p.id);c.id=p.id;c.addedAt=p.addedAt;if(p.sourceHash!==c.sourceHash)changed++;if(!c.image?.url&&p.image?.url)c.image=p.image;if(p.validation==='verified'&&p.sourceHash===c.sourceHash)c.validation='verified'}return c});
 // A ausência no índice, por si só, não comprova que a carta foi removida do jogo.
 const retained=old.size;cards.push(...old.values());return {cards:cards.map(applyManualCard),added,changed,retained};
}
interface CardChange{id:string;name:string;kind:string;fields:string[];previousRevision:number|null;revision:number}
export function changeReport(cards:Card[],previous:Card[]){const old=new Map(previous.map(c=>[c.id,c]));const fields=(['name','categories','packs','collections','events','seasons','rarity','stats','abilities','image','availability','obtainment'] as const);return cards.flatMap<CardChange>(c=>{const p=old.get(c.id);if(!p)return[{id:c.id,name:c.name,kind:'added',fields:[],previousRevision:null,revision:c.sourceRevision}];const changed=fields.filter(f=>{if(f==='abilities')return JSON.stringify(c.abilities.map(a=>({name:a.name.en,effect:a.effect.en})))!==JSON.stringify(p.abilities.map(a=>({name:a.name.en,effect:a.effect.en})));if(f==='obtainment')return c.obtainment.en!==p.obtainment.en;return JSON.stringify(c[f])!==JSON.stringify(p[f])});return changed.length?[{id:c.id,name:c.name,kind:'modified',fields:changed,previousRevision:p.sourceRevision,revision:c.sourceRevision}]:[]})}
export async function importData(args=process.argv.slice(2)){
 const offline=args.includes('--offline');const update=args.includes('--update');const seed=args.includes('--seed');const now=new Date().toISOString();
 await fs.mkdir(CACHE,{recursive:true});let lock:fs.FileHandle|undefined;const lockFile=path.join(ROOT,'data/import.lock');
 try{const oldPid=Number(await fs.readFile(lockFile,'utf8'));try{process.kill(oldPid,0)}catch(e){if((e as NodeJS.ErrnoException).code==='ESRCH')await fs.unlink(lockFile)}}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e}
 try{lock=await fs.open(lockFile,'wx');await lock.writeFile(String(process.pid))}catch{throw new Error('Já existe uma importação em andamento. Se foi interrompida, remova data/import.lock após verificar o processo.')}
 try{
 const checkpointFile=path.join(ROOT,'data/checkpoint.json');const checkpoint=await readJson<{startedAt?:string;completedAt?:string}|null>(checkpointFile,null);sessionSince=checkpoint?.startedAt&&!checkpoint.completedAt?Date.parse(checkpoint.startedAt):Date.parse(now);await writeJson(checkpointFile,{startedAt:new Date(sessionSince).toISOString()});
 const previous=await readJson<Database|null>(DB,null);const memory={...await readJson<Memory>(path.join(ROOT,'data/translation-drafts.json'),{}),...await readJson<Memory>(path.join(ROOT,'data/translations.json'),{})};
 let pages:Page[]=[];let allCategories:string[]=[];let discovered:Array<{pageid:number;title:string}>=[];
 if(seed){for(const name of await fs.readdir(path.join(ROOT,'data/source'))){const j=await readJson<APIResult>(path.join(ROOT,'data/source',name),{});pages.push(...Object.values(j.query?.pages||{}))}discovered=pages.map(p=>({pageid:p.pageid,title:p.title}));allCategories=(await readJson<APIResult>(path.join(ROOT,'data/probe-categories.json'),{})).query?.allcategories?.map(c=>c['*'])||[]}
 else{
 let continuation:Record<string,string>={};do{const j=await api({action:'query',list:'allpages',aplimit:'max',...continuation},{offline,refresh:update});discovered.push(...j.query?.allpages||[]);continuation=j.continue||{}}while(Object.keys(continuation).length);
 continuation={};do{const j=await api({action:'query',list:'allcategories',aclimit:'max',...continuation},{offline,refresh:update});allCategories.push(...j.query?.allcategories?.map(c=>c['*'])||[]);continuation=j.continue||{}}while(Object.keys(continuation).length);
 for(let i=0;i<discovered.length;i+=40){const group=discovered.slice(i,i+40);const j=await api({action:'query',pageids:group.map(p=>p.pageid).join('|'),prop:'revisions|categories',rvprop:'content|timestamp|ids',rvslots:'main',cllimit:'max'},{offline,refresh:update});pages.push(...Object.values(j.query?.pages||{}));await writeJson(path.join(ROOT,'data/source',`batch-${i}.json`),j);console.log(`Páginas: ${Math.min(i+40,discovered.length)}/${discovered.length}`)}
 }
 const indexPage=pages.find(p=>p.title==='Card Index');if(!indexPage?.revisions)throw new Error('Card Index não acessível: a base anterior foi preservada.');
 const index=parseIndex(indexPage.revisions[0].slots.main['*']);const byKey=new Map(pages.map(p=>[key(p.title),p]));
 const identityOverrides=await readJson<Record<string,{canonical:string;reason:string}>>(path.join(ROOT,'data/identity-overrides.json'),{});
 const redirects=new Map<string,string>();for(const p of pages){const target=p.revisions?.[0]?.slots.main['*'].match(/^\s*#redirect\s*\[\[([^\]]+)\]\]/i)?.[1];if(target)redirects.set(key(p.title),key(target))}
 for(const [alias,value]of Object.entries(identityOverrides))redirects.set(key(alias),key(value.canonical));
 const resolve=(title:string)=>{let k=key(title);for(let i=0;i<8&&redirects.has(k);i++)k=redirects.get(k)!;return k};
 const discoveredCards=pages.filter(p=>/^Card[ _]index[ _]-/i.test(p.title));const cards:Card[]=[];const excluded:Database['discovery']['excluded']=[];const excludedIds=new Set<string>();
 for(const page of pages){if(Object.keys(identityOverrides).some(alias=>key(alias)===key(page.title)))continue;const entries=index.entries.filter(e=>resolve(e.title)===key(page.title));const card=parseCard(page,entries,memory,now);if(card){const nonGame=card.issues.find(i=>i.includes('não existe no jogo'));if(nonGame){excluded.push({name:card.name,sourceUrl:card.sourceUrl,reason:nonGame});excludedIds.add(card.id);continue}for(const [alias,target]of redirects)if(target===key(page.title))card.aliases.push(alias.replace(/^card index\s*-\s*/i,''));cards.push(card)}}
 const missingEntries=index.entries.filter(e=>!byKey.has(resolve(e.title)));
 for(const entry of missingEntries){if(cards.some(c=>key(c.name)===key(entry.title.replace(/^Card index\s*-\s*/i,''))))continue;const name=entry.title.replace(/^Card index\s*-\s*/i,'');const empty=()=>translation('',memory);const c:Card={id:'acc-index-'+hash(key(entry.title)).slice(0,12),pageId:indexPage.pageid,name,namePt:null,aliases:[],image:{file:entry.file,url:null,local:null,width:null,height:null,descriptionUrl:null,license:null,licenseUrl:null,author:null,offlineAllowed:false},franchises:[],collections:[],packs:[],categories:[entry.category],type:'other',typeOriginal:null,events:[],seasons:[],rarity:null,chance:null,obtainment:empty(),obtainmentTags:[],availability:entry.category==='Unobtainable Cards'?'unobtainable':'unknown',availabilityEvidence:'Card Index: '+entry.category,stats:[],abilities:[],variants:[],notes:empty(),sourceUrl:WIKI+'/wiki/Card_Index',sourceRevision:indexPage.revisions[0].revid,sourceUpdatedAt:indexPage.revisions[0].timestamp,updatedAt:now,addedAt:now,sourceHash:hash(JSON.stringify(entry)),validation:'incomplete',issues:['Carta documentada apenas no índice. A página individual não existe ou não foi encontrada.'],translationStatus:'pending'};cards.push(c)}
 const fileNames=[...new Set(cards.map(c=>c.image?.file).filter((v):v is string=>!!v))];const images=new Map<string,Record<string,unknown>>();
 for(let i=0;i<fileNames.length;i+=40){const group=fileNames.slice(i,i+40);const j=await api({action:'query',titles:group.map(f=>'File:'+f).join('|'),prop:'imageinfo',iiprop:'url|size|extmetadata',iilimit:'1'},{offline,refresh:update});for(const p of Object.values(j.query?.pages||{}))if(p.imageinfo?.[0])images.set(key(p.title.replace(/^File:/,'')),p.imageinfo[0]);console.log(`Imagens: ${Math.min(i+40,fileNames.length)}/${fileNames.length}`)}
 const associations=await readJson<Record<string,{franchise:string;status:string;source:string}>>(path.join(ROOT,'data/franchise-associations.json'),{});
 const reviewedCards=await readJson<Record<string,{namePt?:string}>>(path.join(ROOT,'data/reviewed-cards.json'),{});
 for(const c of cards){const info=c.image?images.get(key(c.image.file)):null;if(c.image&&info){const ext=(info.extmetadata||{}) as Record<string,{value:string}>;Object.assign(c.image,{url:typeof info.url==='string'?info.url:null,width:typeof info.width==='number'?info.width:null,height:typeof info.height==='number'?info.height:null,descriptionUrl:typeof info.descriptionurl==='string'?info.descriptionurl:null,license:ext.LicenseShortName?.value||null,licenseUrl:ext.LicenseUrl?.value||null,author:ext.Artist?.value?.replace(/<[^>]*>/g,'')||null});c.image.offlineAllowed=false;}
 if(!c.image?.url)c.issues.push('Imagem não resolvida pela API.');
 const association=associations[c.id];if(association?.status==='confirmed')c.franchises=[association.franchise];
 c.namePt=reviewedCards[c.name]?.namePt||null;
 // A tradução só está concluída quando todos os campos de texto exibidos foram traduzidos, inclusive nomes e notas.
 const texts=[c.obtainment,c.notes,...c.abilities.flatMap(a=>[a.name,a.effect])];c.translationStatus=texts.every(t=>t.status==='translated')&&c.abilities.length>0?'translated':texts.some(t=>t.status==='review')?'review':'pending';
 c.validation=c.issues.length?'review':'incomplete';
 }
 const aliasIds=new Set(Object.keys(identityOverrides).map(alias=>byKey.get(key(alias))?.pageid).filter(Boolean).map(id=>'acc-'+id));
 const merge=mergeCards(cards,(previous?.cards||[]).filter(c=>!aliasIds.has(c.id)&&!excludedIds.has(c.id)));const unresolved=[...new Set(missingEntries.map(e=>e.title)),...index.unlinkedImages.map(f=>'Imagem sem ligação de carta: '+f)];
 const db:Database={schemaVersion:1,generatedAt:now,source:WIKI+'/wiki/Card_Index',sourceLicense:'Conteúdo textual: CC BY-SA, salvo indicação em contrário. Imagens têm direitos individuais; consulte a página de cada arquivo.',cards:merge.cards.sort((a,b)=>a.name.localeCompare(b.name)),discovery:{pages:discovered.length,cardPages:discoveredCards.length,indexReferences:new Set(index.entries.map(e=>resolve(e.title))).size,unresolved,categories:[...new Set([...index.categories,...allCategories])],failedPages:[],excluded,coverageNote:'Cruzamento do índice, de todas as páginas públicas do namespace principal, redirecionamentos, templates de ficha, categorias e metadados de imagens pela API MediaWiki. Páginas de skin/borda não foram convertidas em cartas independentes. Não comprova cobertura de todas as cartas do jogo. Valores não documentados permanecem nulos; franquias exigem associação confirmada. Disponibilidade reflete a documentação, não uma consulta ao jogo.'},history:[...(previous?.history||[]).slice(-29),{at:now,added:merge.added,changed:merge.changed,retained:merge.retained,summary:update?'Atualização da Wiki e da memória de traduções':'Importação da Wiki oficial'}]};
 DatabaseSchema.parse(db);await writeJson(path.join(ROOT,'reports/changes.json'),{at:now,changes:changeReport(db.cards,previous?.cards||[]),identityReconciliations:identityOverrides,excluded,retained:merge.retained});await commitDatabase(DB,db,{backupDir:path.join(ROOT,'data/backups')});await writeJson(path.join(ROOT,'reports/validation.json'),makeReport(db));await writeJson(path.join(ROOT,'reports/discovery.json'),{indexCategories:index.categories,wikiCategories:allCategories,unlinkedImages:index.unlinkedImages,unresolved,indexReferences:index.entries.length,pagesNotInIndex:cards.filter(c=>!index.entries.some(e=>resolve(e.title)===key(decodeURIComponent(c.sourceUrl.split('/wiki/')[1])))).map(c=>c.name)});await writeJson(path.join(ROOT,'data/checkpoint.json'),{completedAt:now,pages:pages.length});console.log(JSON.stringify(makeReport(db),null,2));return db;
 }catch(e){await writeJson(path.join(ROOT,'reports/last-import-error.json'),{at:now,error:String(e),previousDatabasePreserved:true});throw e}finally{await lock?.close();await fs.unlink(path.join(ROOT,'data/import.lock')).catch(()=>{})}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))importData().catch(e=>{console.error(e);process.exitCode=1});
