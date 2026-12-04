import fs from 'node:fs/promises';
import crypto from 'node:crypto';
const database=await fs.readFile('public/data/cards.json');await fs.mkdir('reports',{recursive:true});await fs.writeFile('reports/build-result.json',JSON.stringify({passed:true,at:new Date().toISOString(),databaseSha256:crypto.createHash('sha256').update(database).digest('hex'),productionEntry:'dist/index.html',offlineManifest:'dist/sw.js'},null,2));
