import fs from 'node:fs/promises';
const dir='data/source';await fs.mkdir(dir,{recursive:true});const pages=JSON.parse(await fs.readFile('data/discovery-pages.json','utf8'));
for(let i=0;i<pages.length;i+=40){const batch=pages.slice(i,i+40); const path=`${dir}/batch-${i}.json`;try{await fs.access(path);continue}catch{};
const url='https://anime-card-clash-official.fandom.com/api.php?'+new URLSearchParams({action:'query',pageids:batch.map(p=>p.pageid).join('|'),prop:'revisions|categories',rvprop:'content|timestamp|ids',rvslots:'main',cllimit:'max',format:'json'});
const r=await fetch(url);if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();if(j.error)throw new Error(JSON.stringify(j.error));await fs.writeFile(path,JSON.stringify(j,null,2));console.log('Cached',i+batch.length,'/',pages.length);await new Promise(r=>setTimeout(r,800));}
