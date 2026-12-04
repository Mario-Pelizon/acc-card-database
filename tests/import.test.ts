import { describe,it,expect,vi,afterEach } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseIndex,parseCard,templateFields,hash,translation,type Page } from '../scripts/parser';
import { commitDatabase } from '../scripts/storage';
import { mergeCards,api,changeReport } from '../scripts/import';
import { DatabaseSchema } from '../src/schema';
const db=DatabaseSchema.parse(JSON.parse(await fs.readFile('public/data/cards.json','utf8')));const card=db.cards.find(c=>c.name==='Green Bomber')!;
afterEach(()=>vi.unstubAllGlobals());
describe('extração oficial',()=>{
 it('separa campos sem quebrar links e templates aninhados',()=>{const f=templateFields('{{Character Card Info Box Template|title1=Card|obtainment=[[Page|Label]]|ability={{Nested|a=b}}|basic_rarity=9}}');expect(f.obtainment).toBe('[[Page|Label]]');expect(f.ability).toBe('{{Nested|a=b}}')});
 it('não cataloga exemplos de documentação de templates como cartas',()=>{expect(parseCard({pageid:1,ns:10,title:'Template:Card Info',revisions:[{revid:1,timestamp:'2026-01-01',slots:{main:{'*':'{{Character Card Info Box Template|title1=Example|image1=Example.jpg}}'}}}]},[],{},'2026-01-01')).toBeNull()});
 it('descobre novas categorias e preserva múltiplas associações',()=>{const w='== New Event Cards ==\n[[File:A.png|link=Card_Index_-_A]]\n== Unobtainable Cards ==\n[[File:A.png|link=Card_Index_-_A]]';const i=parseIndex(w);expect(i.categories).toEqual(['New Event Cards','Unobtainable Cards']);expect(i.entries).toHaveLength(2)});
 it('importa a ficha real e detecta divergência entre ficha e tabela',async()=>{const p=JSON.parse(await fs.readFile('tests/fixtures/wiki-sample.json','utf8')).parse;const source:Page={pageid:p.pageid,title:p.title,revisions:[{revid:1,timestamp:'2026-01-01',slots:{main:{'*':p.wikitext['*']}}}]};const c=parseCard(source,[],{},'2026-01-01')!;expect(c.name).toBe('Awakened Dark Avenger');expect(c.stats[0].health).toBe('744');expect(c.abilities[0].effect.en).toContain('10%');expect(c.issues.some(x=>x.includes('Divergência'))).toBe(true)});
 it('preserva variantes sem transformá-las em novas cartas',()=>{expect(card.variants.length).toBeGreaterThan(0);expect(card.variants.every(v=>v.kind==='skin')).toBe(true)});
 it('marca textos novos e alterados para tradução',()=>{const en='20% damage',memory={[hash(en)]:{en,pt:'20% de dano',reviewed:true}};expect(translation(en,memory).status).toBe('translated');expect(translation('25% damage',memory).status).toBe('pending');expect(translation('20% healing',memory).status).toBe('pending')});
 it('preserva cartas ausentes de uma atualização e a data de inclusão',()=>{const previous=structuredClone(card),next={...structuredClone(card),addedAt:'2099'};const result=mergeCards([next],[previous,{...structuredClone(card),id:'retained'}]);expect(result.retained).toBe(1);expect(result.cards).toHaveLength(2);expect(result.cards[0].addedAt).toBe(previous.addedAt)});
 it('preserva o ID de carta antes documentada somente no índice',()=>{const previous={...structuredClone(card),id:'acc-index-abc'};const result=mergeCards([structuredClone(card)],[previous]);expect(result.cards).toHaveLength(1);expect(result.cards[0].id).toBe('acc-index-abc')});
 it('identifica campos modificados sem tratar uma tradução como alteração da Wiki',()=>{const next=structuredClone(card);next.rarity='999';next.image!.url='https://example.com/new.png';next.abilities[0].effect.pt='Outra tradução';expect(changeReport([next],[card])[0].fields).toEqual(['rarity','image'])});
});
describe('falhas, interrupções e substituição atômica',()=>{
 it('preserva a base anterior quando a nova base é inválida',async()=>{const dir=await fs.mkdtemp(path.join(os.tmpdir(),'acc-test-'));const file=path.join(dir,'cards.json');try{await fs.writeFile(file,JSON.stringify(db));await expect(commitDatabase(file,{schemaVersion:5})).rejects.toThrow();expect(JSON.parse(await fs.readFile(file,'utf8')).cards.length).toBe(db.cards.length)}finally{await fs.rm(dir,{recursive:true,force:true})}});
 it('ignora arquivo temporário deixado por interrupção e cria backup válido',async()=>{const dir=await fs.mkdtemp(path.join(os.tmpdir(),'acc-test-'));const file=path.join(dir,'cards.json');try{await fs.writeFile(file,JSON.stringify(db));await fs.writeFile(file+'.next','incompleto');await commitDatabase(file,db);expect(DatabaseSchema.safeParse(JSON.parse(await fs.readFile(file,'utf8'))).success).toBe(true);expect((await fs.readdir(path.join(dir,'backups'))).length).toBe(1)}finally{await fs.rm(dir,{recursive:true,force:true})}});
 it('interrompe em HTTP 403 sem contornar nem repetir bloqueios',async()=>{const fetch=vi.fn().mockResolvedValue(new Response('blocked',{status:403}));vi.stubGlobal('fetch',fetch);await expect(api({action:'query',testId:String(Date.now())},{refresh:true})).rejects.toThrow('bloqueado');expect(fetch).toHaveBeenCalledTimes(1)});
 it('falha offline sem cache de modo explícito',async()=>{await expect(api({action:'query',testId:'uncached-'+Date.now()},{offline:true})).rejects.toThrow('cache')});
});
