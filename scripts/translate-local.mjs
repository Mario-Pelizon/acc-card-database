/** Etapa opcional de preparação. Não é executada pelo navegador nem durante a inicialização normal. */
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { pipeline,env } from '@huggingface/transformers';
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const numbers=s=>(s.match(/\d+(?:[.,]\d+)*(?:\s*%|[KMBTQ](?=\b)|x(?=\b))?/gi)||[]).map(t=>t.replace(/\s/g,'')).sort();
env.cacheDir='./data/models';
const model='Xenova/opus-mt-en-ROMANCE';
// Baixe o tokenizador uma vez e depois carregue-o localmente. Os marcadores de idioma devem
// ser registrados como unidades indivisíveis no tokenizador rápido do Transformers.js.
const initial=await pipeline('translation',model,{dtype:'q8',session_options:{intraOpNumThreads:3}});await initial.dispose();
const tokenizerPath=`data/models/${model}/tokenizer.json`;const tokenizer=JSON.parse(await fs.readFile(tokenizerPath,'utf8'));
for(const [id,[content]]of tokenizer.model.vocab.entries())if(/^>>.*<<$/.test(content)&&!tokenizer.added_tokens.some(x=>x.content===content))tokenizer.added_tokens.push({id,content,single_word:false,lstrip:false,rstrip:false,normalized:false,special:true});
await fs.writeFile(tokenizerPath,JSON.stringify(tokenizer));
const translate=await pipeline('translation',`./data/models/${model}`,{dtype:'q8',session_options:{intraOpNumThreads:3}});
const db=JSON.parse(await fs.readFile('public/data/cards.json','utf8'));
let drafts={};try{drafts=JSON.parse(await fs.readFile('data/translation-drafts.json','utf8'))}catch{}
const tasks=new Map();for(const c of db.cards)for(const t of [c.obtainment,c.notes,...c.abilities.flatMap(a=>[a.name,a.effect])])if(t.en&&t.status!=='translated'&&!drafts[hash(t.en)])tasks.set(hash(t.en),t.en);
let i=0;let reviewed=JSON.parse(await fs.readFile('data/translations.json','utf8'));
for(const [id,en]of tasks){
 if(i%10===0)reviewed=JSON.parse(await fs.readFile('data/translations.json','utf8'));if(reviewed[id]?.reviewed){console.log(`${++i}/${tasks.size} já revisado`);continue}
 // Traduza frases completas considerando o contexto, sem se limitar a substituir palavras.
 // Divida o texto apenas entre parágrafos ou frases para respeitar a janela de contexto do modelo.
 const chunks=[];for(const paragraph of en.split(/\n\s*\n/)){if(paragraph.length<900)chunks.push(paragraph);else{const sentences=paragraph.match(/[^]*?[.!?](?=\s+[A-Z(]|$)|[^]+$/g)||[paragraph];let chunk='';for(const sentence of sentences){if(chunk.length+sentence.length>900&&chunk){chunks.push(chunk);chunk=''}chunk+=(chunk?' ':'')+sentence}if(chunk)chunks.push(chunk)}}
 const output=[];try{for(const chunk of chunks){const result=await translate('>>pt_BR<< '+chunk,{max_new_tokens:Math.min(512,Math.max(60,Math.ceil(chunk.length/2)+32)),num_beams:1});output.push(result[0].translation_text)}const pt=output.join('\n\n');drafts[id]={en,pt,reviewed:false,engine:model,numbersPreserved:JSON.stringify(numbers(en))===JSON.stringify(numbers(pt)),createdAt:new Date().toISOString()}}catch(e){console.error('Translation failed',id,String(e))}
 await fs.writeFile('data/translation-drafts.json.next',JSON.stringify(drafts,null,2));await fs.rename('data/translation-drafts.json.next','data/translation-drafts.json');console.log(`${++i}/${tasks.size} textos preparados`);
}
await translate.dispose();console.log('Rascunhos concluídos. Execute npm run data:translate para incorporá-los como revisão pendente.');
