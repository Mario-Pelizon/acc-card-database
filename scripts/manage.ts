import fs from 'node:fs/promises';
import { DatabaseSchema,type Translation } from '../src/schema';
import { hash,translation,type Memory } from './parser';
import { readJson,writeJson,commitDatabase } from './storage';
import { makeReport } from './report';
import { numbersPreserved } from '../src/lib/translation';
const file='public/data/cards.json';const db=DatabaseSchema.parse(await readJson(file,null));
const command=process.argv[2];
if(command==='translations'){
 const reviewed=await readJson<Memory>('data/translations.json',{});const drafts=await readJson<Memory>('data/translation-drafts.json',{});const memory={...drafts,...reviewed};const queue:Array<{hash:string;en:string;pt:string|null;cards:string[];field:string}>=[];
 for(const c of db.cards){const fields:Array<[string,Translation]>=[['obtainment',c.obtainment],['notes',c.notes],...c.abilities.flatMap(a=>[['abilityName',a.name],['effect',a.effect]] as Array<[string,Translation]>)];for(const [field,t]of fields){const tr=translation(t.en,memory);if(tr.pt!==null||!t.pt)Object.assign(t,tr);if(t.en&&t.status!=='translated'){const item=queue.find(x=>x.hash===hash(t.en));if(item)item.cards.push(c.name);else queue.push({hash:hash(t.en),en:t.en,pt:t.pt,cards:[c.name],field})}}
 const ts=[c.obtainment,c.notes,...c.abilities.flatMap(a=>[a.name,a.effect])];c.translationStatus=ts.every(t=>t.status==='translated')&&c.abilities.length?'translated':ts.some(t=>t.status==='review')?'review':'pending'}
 await commitDatabase(file,db,{backupDir:'data/backups'});await writeJson('data/translation-queue.json',queue);console.log(`${queue.length} textos aguardando tradução/revisão. Memória: ${Object.keys(memory).length} textos.`);
}
const report=makeReport(db);if(db.cards.some(c=>[c.obtainment,c.notes,...c.abilities.flatMap(a=>[a.name,a.effect])].some(t=>t.status==='translated'&&t.pt&&!numbersPreserved(t.en,t.pt))))throw new Error('Tradução publicada com números divergentes.');
await writeJson('reports/validation.json',report);await fs.mkdir('public/data',{recursive:true});await writeJson('public/data/report.json',report);
console.log(JSON.stringify(report,null,2));
