import fs from 'node:fs/promises';
import path from 'node:path';
const collect=async dir=>(await Promise.all((await fs.readdir(dir,{withFileTypes:true})).filter(e=>e.name!=='backups').map(e=>e.isDirectory()?collect(path.join(dir,e.name)):[path.join(dir,e.name)]))).flat();
const files=(await collect('dist')).filter(f=>!f.endsWith('sw.js')).map(f=>'/'+f.replace(/\\/g,'/').replace(/^dist\//,''));const version=Date.now();
await fs.writeFile('dist/sw.js',`const CACHE='acc-${version}';const FILES=${JSON.stringify(files)};
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('acc-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/'))return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}return r}).catch(()=>caches.match(e.request).then(r=>r||(e.request.mode==='navigate'?caches.match('/index.html'):Response.error()))))});
`);console.log(`Offline: ${files.length} arquivos locais incluídos.`);
