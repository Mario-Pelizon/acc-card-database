import { z } from 'zod';
export const PreferencesSchema=z.object({query:z.string(),filters:z.record(z.string(),z.array(z.string())),tagFilters:z.array(z.string()).optional(),sort:z.enum(['name-asc','name-desc','rarity-desc','rarity-asc','collection','newest']),group:z.enum(['auto','none','franchises','collections','events','seasons','packs','moons','raids','towers','dungeons','worldboss','banners','categories']),size:z.enum(['small','medium','large']),page:z.number().int().positive(),language:z.enum(['pt','en'])});
export type Preferences=z.infer<typeof PreferencesSchema>;
export const defaults:Preferences={query:'',filters:{},sort:'name-asc',group:'auto',size:'medium',page:1,language:'pt'};
export function loadPreferences():Preferences{try{const result=PreferencesSchema.safeParse(JSON.parse(localStorage.getItem('acc:preferences')||'null'));return result.success?result.data:defaults}catch{return defaults}}
