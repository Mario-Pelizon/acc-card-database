import { parseDatabase,type Database } from '../schema';
const open=()=>new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('acc-local',2);r.onupgradeneeded=()=>{for(const name of ['database','images'])if(!r.result.objectStoreNames.contains(name))r.result.createObjectStore(name)};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
export const artKey=(file:string)=>file.replaceAll('_',' ').normalize('NFC').toLowerCase();
export async function getImportedArtKeys(): Promise<Set<string>> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const request = db.transaction('images').objectStore('images').getAllKeys();
    request.onsuccess = () => { db.close(); resolve(new Set(request.result.filter(key => typeof key === 'string'))); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}
const artCache=new Map<string,Promise<string|null>>();
export function getLocalArt(file:string):Promise<string|null>{const key=artKey(file);const existing=artCache.get(key);if(existing)return existing;const pending=(async()=>{const db=await open();return new Promise<string|null>((resolve,reject)=>{const r=db.transaction('images').objectStore('images').get(key);r.onsuccess=()=>{db.close();resolve(r.result instanceof Blob?URL.createObjectURL(r.result):null)};r.onerror=()=>{db.close();reject(r.error)}})})();artCache.set(key,pending);return pending}
export async function importArt(files:FileList,cards:Database['cards']){const known=new Set(cards.map(c=>c.image?.file).filter((v):v is string=>!!v).map(artKey));const accepted=[...files].filter(f=>known.has(artKey(f.name))&&/^image\/(png|jpeg|webp|gif)$/.test(f.type)&&f.size<=20*1024*1024);const db=await open();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('images','readwrite');for(const file of accepted)tx.objectStore('images').put(file,artKey(file.name));tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}});for(const file of accepted){const key=artKey(file.name);artCache.get(key)?.then(url=>{if(url)URL.revokeObjectURL(url)});artCache.delete(key)}window.dispatchEvent(new Event('acc:art-updated'));return {imported:accepted.length,ignored:files.length-accepted.length}}
export async function getLocalDatabase():Promise<Database|null>{const db=await open();return new Promise((resolve,reject)=>{const r=db.transaction('database').objectStore('database').get('current');r.onsuccess=()=>{db.close();resolve(r.result?parseDatabase(r.result):null)};r.onerror=()=>{db.close();reject(r.error)}})}
export async function saveLocalDatabase(value:unknown){const parsed=parseDatabase(value);const db=await open();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('database','readwrite');tx.objectStore('database').put(parsed,'current');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}});return parsed}
export async function clearLocalDatabase(){const db=await open();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('database','readwrite');tx.objectStore('database').delete('current');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)})}
export async function fetchDatabase(){const r=await fetch('/data/cards.json',{cache:'no-cache'});if(!r.ok)throw new Error('Não foi possível carregar a base local.');return parseDatabase(await r.json())}
export function downloadDatabase(db:Database){const url=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='anime-card-clash-base.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
