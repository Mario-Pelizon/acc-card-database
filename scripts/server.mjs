import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dev=process.argv.includes('--dev');const port=Number(process.env.ACC_PORT||4173);let vite;
if(dev){const {createServer}=await import('vite');vite=await createServer({root,server:{middlewareMode:true},appType:'spa'})}
let state={available:true,running:false,error:null,message:'Serviço local pronto.'};
const appName='anime-card-clash-database';
const openBrowser=()=>{if(process.argv.includes('--open')&&process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',`http://127.0.0.1:${port}`],{windowsHide:true,stdio:'ignore'}).on('error',e=>console.error('Abra o endereço no navegador:',String(e)))};
const json=(res,status,data)=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data))};
const server=http.createServer(async(req,res)=>{
 const expected=`127.0.0.1:${port}`;if(![expected,`localhost:${port}`].includes(req.headers.host||'')){json(res,403,{error:'Host não autorizado.'});return}
 const url=new URL(req.url,`http://${expected}`);
 if(url.pathname.startsWith('/api/')){
 if(req.headers.origin&&!['http://'+expected,`http://localhost:${port}`].includes(req.headers.origin)){json(res,403,{error:'Origem não autorizada.'});return}
 if(url.pathname==='/api/status'&&req.method==='GET'){json(res,200,{...state,app:appName});return}
 if(url.pathname==='/api/update'&&req.method==='POST'){
 if(state.running){json(res,409,{error:'Já existe uma atualização em execução.'});return}state={available:true,running:true,error:null,message:'Consultando a API oficial…'};
 const child=spawn(process.execPath,[path.join(root,'node_modules/tsx/dist/cli.mjs'),path.join(root,'scripts/import.ts'),'--update'],{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']});let errors='';
 child.stdout.on('data',d=>{const text=d.toString().trim();if(text.startsWith('Páginas:')||text.startsWith('Imagens:'))state.message=text.split('\n').at(-1)});child.stderr.on('data',d=>{errors=(errors+d).slice(-3000)});
 child.on('error',e=>{state={available:true,running:false,error:String(e),message:'Atualização não concluída.'}});child.on('exit',code=>{state={available:true,running:false,error:code===0?null:errors||`Atualizador encerrou com código ${code}.`,message:code===0?'Base atualizada e validada.':'A base anterior foi preservada.'}});json(res,202,{started:true});return}
 json(res,404,{error:'Rota não encontrada.'});return;
 }
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
 if(vite){vite.middlewares(req,res);return}
 try{
 const dist=path.join(root,'dist');let pathname=decodeURIComponent(url.pathname);if(pathname==='/'||!path.extname(pathname))pathname='/index.html';
 const file=path.resolve(dist,'.'+pathname);if(!file.startsWith(dist+path.sep)){res.writeHead(403);res.end();return}
 const ext=path.extname(file);const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
 // O servidor entrega o JSON da base diretamente, sem precisar recompilar o aplicativo a cada atualização.
 const actual=pathname==='/data/cards.json'?path.join(root,'public/data/cards.json'):pathname==='/data/report.json'?path.join(root,'reports/validation.json'):file;
 const content=await fs.readFile(actual);res.writeHead(200,{'content-type':types[ext]||'application/octet-stream','cache-control':pathname.includes('/assets/')?'public, max-age=31536000, immutable':'no-cache','x-content-type-options':'nosniff'});res.end(req.method==='HEAD'?undefined:content);
 }catch{res.writeHead(404);res.end('Recurso não encontrado.')}
});
server.on('error',async e=>{if(e.code==='EADDRINUSE'){try{const existing=await(await fetch(`http://127.0.0.1:${port}/api/status`,{signal:AbortSignal.timeout(2000)})).json();if(existing.app===appName){console.log(`O aplicativo já está em execução: http://127.0.0.1:${port}`);openBrowser();await vite?.close();return}}catch{}console.error(`A porta ${port} já está em uso. Defina ACC_PORT para escolher outra porta.`)}else console.error(e);await vite?.close();process.exitCode=1});
server.listen(port,'127.0.0.1',()=>{console.log(`Anime Card Clash: http://127.0.0.1:${port}${dev?' (desenvolvimento)':''}`);openBrowser()});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{server.close();vite?.close();process.exit(0)});
