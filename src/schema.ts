import { z } from 'zod';
import { numbersPreserved } from './lib/translation';
import {applyManualDatabase} from './lib/manual';
const text = z.string().nullable();
const webUrl=z.string().url().refine(v=>/^https?:\/\//i.test(v),'URL deve usar HTTP ou HTTPS.');
const translated = z.object({en:z.string(),pt:text,status:z.enum(['translated','pending','review']),sourceHash:z.string()}).superRefine((v,ctx)=>{if(v.status==='translated'&&v.en&&(!v.pt||!numbersPreserved(v.en,v.pt)))ctx.addIssue({code:'custom',message:'Tradução concluída ausente ou com números divergentes.'})});
const image = z.object({file:z.string(),url:webUrl.nullable(),local:text,width:z.number().nullable(),height:z.number().nullable(),descriptionUrl:webUrl.nullable(),license:text,licenseUrl:webUrl.nullable(),author:text,offlineAllowed:z.boolean()});
const verification=z.object({kind:z.literal('game-capture'),version:z.string(),update:z.string(),source:z.string(),cardAsset:z.string().optional(),effectAsset:z.string().optional(),manifest:z.string(),verifiedAt:z.string(),limited:z.boolean().optional(),statsNote:z.string().optional(),notes:z.array(z.string()),markers:z.array(z.object({label:z.string(),text:translated})),previous:z.record(z.string(),z.unknown())});
export const CardSchema = z.object({
 id:z.string().min(1),pageId:z.number().int().positive(),name:z.string().min(1),namePt:text,aliases:z.array(z.string()),
 image:image.nullable(),franchises:z.array(z.string()),collections:z.array(z.string()),packs:z.array(z.string()),categories:z.array(z.string()),
 type:z.enum(['attack','support','other']),typeOriginal:text,events:z.array(z.string()),seasons:z.array(z.object({kind:z.enum(['battle-pass','competitive','anime','unknown']),name:z.string()})),
 rarity:text,chance:text,obtainment:translated,obtainmentTags:z.array(z.string()),availability:z.enum(['obtainable','conditional','unobtainable','unknown']),availabilityEvidence:text,
 stats:z.array(z.object({border:z.string(),rarity:text,health:text,damage:text,raw:text})),
 abilities:z.array(z.object({name:translated,effect:translated,conditions:text,limitations:text})),variants:z.array(z.object({name:z.string(),kind:z.enum(['skin','border','form']),image:image.nullable()})),
 notes:translated,sourceUrl:webUrl,sourceRevision:z.number(),sourceUpdatedAt:z.string(),updatedAt:z.string(),addedAt:z.string(),sourceHash:z.string(),
 validation:z.enum(['verified','incomplete','review']),issues:z.array(z.string()),translationStatus:z.enum(['translated','pending','review']),verification:verification.optional(),
});
export const DatabaseSchema=z.object({schemaVersion:z.literal(1),generatedAt:z.string(),source:webUrl,sourceLicense:z.string(),cards:z.array(CardSchema),discovery:z.object({pages:z.number(),cardPages:z.number(),indexReferences:z.number(),unresolved:z.array(z.string()),categories:z.array(z.string()),failedPages:z.array(z.string()),excluded:z.array(z.object({name:z.string(),sourceUrl:webUrl,reason:z.string()})).default([]),coverageNote:z.string()}),history:z.array(z.object({at:z.string(),added:z.number(),changed:z.number(),retained:z.number(),summary:z.string()}))}).superRefine((db,ctx)=>{const ids=new Set<string>();for(const [i,c]of db.cards.entries()){if(ids.has(c.id))ctx.addIssue({code:z.ZodIssueCode.custom,path:['cards',i,'id'],message:'Identificador duplicado'});ids.add(c.id)}});
export type Card=z.infer<typeof CardSchema>;
export type Database=z.infer<typeof DatabaseSchema>;
export type Translation=z.infer<typeof translated>;
export function parseDatabase(value:unknown):Database{return DatabaseSchema.parse(applyManualDatabase(DatabaseSchema.parse(value)))}
