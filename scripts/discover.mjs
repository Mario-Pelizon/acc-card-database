import fs from 'node:fs/promises';
const api='https://anime-card-clash-official.fandom.com/api.php';
let j=JSON.parse(await fs.readFile('data/probe-pages.json','utf8')),pages=j.query.allpages;
while(j.continue){await new Promise(r=>setTimeout(r,700));j=await(await fetch(api+'?'+new URLSearchParams({action:'query',list:'allpages',aplimit:'max',format:'json',...j.continue}))).json();pages.push(...j.query.allpages)}
await fs.writeFile('data/discovery-pages.json',JSON.stringify(pages,null,2));console.log('pages',pages.length,'card pages',pages.filter(x=>/^Card[ _]index[ _]-/i.test(x.title)).length); console.log(pages.filter(x=>!/^Card[ _]index[ _]-/i.test(x.title)).map(x=>x.title).join('\n'));
const titles=['Card Index - Green Bomber','Card Index - Substitution Log','Card Index - Sun Deity','Card Index - Cosmic Deity','Template:Character Card Info Box Template v3.9.11 V2'];
const r=await(await fetch(api+'?'+new URLSearchParams({action:'query',titles:titles.join('|'),prop:'revisions',rvprop:'content|timestamp|ids',rvslots:'main',format:'json',redirects:'1'}))).json();await fs.writeFile('data/probe-batch.json',JSON.stringify(r,null,2));for(const p of Object.values(r.query.pages)) console.log('\nPAGE',p.title,'\n',p.revisions?.[0]?.slots.main['*']);
