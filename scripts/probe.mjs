import fs from 'node:fs/promises';
const api='https://anime-card-clash-official.fandom.com/api.php';
for(const [name,params] of Object.entries({index:{action:'parse',page:'Card Index',prop:'wikitext|text|links|images|categories'},categories:{action:'query',list:'allcategories',aclimit:'max'},pages:{action:'query',list:'allpages',aplimit:'max'},sample:{action:'parse',page:'Card Index - Awakened Dark Avenger',prop:'wikitext|text|images|categories'}})){
const r=await fetch(api+'?'+new URLSearchParams({...params,format:'json'}));const t=await r.text(); await fs.writeFile('data/probe-'+name+'.json',t); console.log(name,r.status,t.length,t.slice(0,160)); await new Promise(r=>setTimeout(r,600));
}
