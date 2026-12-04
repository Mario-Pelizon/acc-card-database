import fs from 'node:fs/promises';
import path from 'node:path';
import { DatabaseSchema, type Database } from '../src/schema';
export async function readJson<T>(file:string,fallback:T):Promise<T>{try{return JSON.parse((await fs.readFile(file,'utf8')).replace(/^\uFEFF/,'')) as T}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return fallback;throw e}}
export async function writeJson(file:string,value:unknown){await fs.mkdir(path.dirname(file),{recursive:true});const temp=file+'.writing-'+process.pid;await fs.writeFile(temp,JSON.stringify(value,null,2)+'\n','utf8');await fs.rename(temp,file)}
export async function commitDatabase(file:string,input:unknown,options:{backupDir?:string}={}):Promise<Database>{
 const db=DatabaseSchema.parse(input);await fs.mkdir(path.dirname(file),{recursive:true});
 const tmp=file+'.next';await writeJson(tmp,db);DatabaseSchema.parse(JSON.parse(await fs.readFile(tmp,'utf8')));
 const backupDir=options.backupDir||path.join(path.dirname(file),'backups');
 try{await fs.access(file);await fs.mkdir(backupDir,{recursive:true});await fs.copyFile(file,path.join(backupDir,`${new Date().toISOString().replace(/[:.]/g,'-')}.json`))}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e}
 await fs.rename(tmp,file);return db;
}
