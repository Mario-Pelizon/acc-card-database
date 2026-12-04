import excluded from '../docs/assets-excluded.json';
import {it,expect} from 'vitest';
import fs from 'node:fs';
import {DatabaseSchema,parseDatabase,type Card} from '../src/schema';
import {numbersPreserved} from '../src/lib/translation';
import {albumGroups,associations,classificationGaps} from '../src/lib/hierarchy';
import {moonOrder,moonIcon} from '../src/lib/moons';
import {mergeCards} from '../scripts/import';
const read=(p:string)=>JSON.parse(fs.readFileSync(p,'utf8'));
const db=DatabaseSchema.parse(read('public/data/cards.json'));
const before=DatabaseSchema.parse(read('tests/fixtures/cards-before-war.json'));
const manifest=read('public/manual_assets/war_of_the_seas/manifest.json');
const reviewed=db.cards.filter(c=>c.verification?.cardAsset);
it('associa os 19 arquivos por identidade, sem adicionar, remover ou duplicar cartas',()=>{
 expect(reviewed).toHaveLength(19);expect(db.cards.map(c=>c.id)).toEqual(before.cards.map(c=>c.id));expect(new Set(db.cards.map(c=>c.name)).size).toBe(db.cards.length);
 for(const item of manifest.cards){const c=db.cards.find(c=>c.id===item.id)!;expect(c.name).toBe(item.name);expect(c.image?.local).toBe('/manual_assets/war_of_the_seas/'+item.card);expect(excluded.files).toContain(c.image!.local!.slice(1));expect(fs.existsSync('public'+c.image!.local)).toBe(false);expect(c.verification?.source).toContain(item.source)}
});
it('preserva dados de origem fora de War of the Seas e todas as bordas não Basic',()=>{
 const source=({updatedAt,translationStatus,obtainment,notes,abilities,...c}:Card)=>({
  ...c,obtainment:obtainment.en,notes:notes.en,
  abilities:abilities.map(a=>({...a,name:a.name.en,effect:a.effect.en})),
 });
 for(const c of db.cards){const old=before.cards.find(o=>o.id===c.id)!;if(!c.verification)expect(source(c)).toEqual(source(old));else expect(c.stats.filter(s=>s.border!=='Basic')).toEqual(old.stats.filter(s=>s.border!=='Basic'));}
 expect(reviewed.filter(c=>c.type==='support').every(c=>c.stats.every(s=>s.health===null&&s.damage===null))).toBe(true);
 expect(reviewed.every(c=>c.validation!=='verified')).toBe(true);
});
it('conserva números, ordem e nomes dos marcadores revisados, sem traits equipáveis',()=>{
 for(const c of reviewed){expect(numbersPreserved(c.abilities[0].effect.en,c.abilities[0].effect.pt!)).toBe(true);for(const m of c.verification!.markers)expect(numbersPreserved(m.text.en,m.text.pt!)).toBe(true);expect(c.verification!.previous.abilities).toBeDefined();expect(c.translationStatus).toBe('translated')}
 const champion=db.cards.find(c=>c.name==='Deity Valley Champion')!;expect(champion.abilities[0].effect.en).toContain('25% lifesteal');
 const poseidon=db.cards.find(c=>c.name==='Poseidon')!;expect(poseidon.abilities[0].effect.en).toContain('cap to 10');expect(poseidon.abilities[0].effect.en).not.toContain('unpreventable');
 const doctor=db.cards.find(c=>c.name==='Monster Doctor')!;expect(doctor.verification!.markers[0].text.en).toContain('6 times');
 expect(db.cards.find(c=>c.name==='Tyrant of the Pirates')!.verification!.markers.some(m=>m.label==='Execution Immunity'&&m.text.en.includes('outside'))).toBe(true);
});
it('protege correções de Wiki, importação JSON e cache anterior sem perder outros registros',()=>{
 const c=before.cards.find(c=>c.name==='Poseidon')!;const merged=mergeCards([structuredClone(c)],before.cards);expect(merged.cards.find(item=>item.id===c.id)!.image?.local).toContain('/manual_assets/');expect(merged.cards).toHaveLength(before.cards.length);
 const restored=parseDatabase(before);expect(restored.cards.find(item=>item.id===c.id)!.abilities[0].effect.en).toContain('cap to 10');
 const raw=read('public/data/cards.json');raw.cards[0].name='Registro editado pelo usuário';expect(parseDatabase(raw).cards[0].name).toBe('Registro editado pelo usuário');
});
it('ordena 12 luas reais e preserva Full Moon e todas as associações anteriores',()=>{
 expect(manifest.moons.map((m:{name:string})=>m.name)).toEqual(moonOrder);for(const name of moonOrder)expect(moonIcon(name)).toBeNull();
 const lunar=db.cards.filter(c=>c.categories.includes('Moon Cycle Cards'));expect(albumGroups(lunar,'moons').map(([n])=>n)).toEqual([...moonOrder,'Full Moon']);
 for(const c of lunar)expect(associations(c,'moons')).toEqual(associations(before.cards.find(b=>b.id===c.id)!,'moons'));
});
it('usa conjuntos documentados e remove apenas pendências resolvidas',()=>{
 for(const m of manifest.cards){const c=db.cards.find(c=>c.id===m.id)!;expect(c.stats[0].health).toBe(m.health);expect(c.stats[0].damage).toBe(m.damage)}
 expect(db.cards.filter(c=>c.collections.includes('Holy Palace')&&c.verification?.cardAsset)).toHaveLength(8);
 expect(reviewed.filter(c=>c.packs.includes('Outlaw Pack'))).toHaveLength(7);
 expect(associations(db.cards.find(c=>c.name==='Tyrant Captain')!,'raids')).toEqual(['Tyrant Captain Raid']);
 expect(associations(db.cards.find(c=>c.name==='Thorn Shepherd')!,'towers')).toEqual(['Holy Palace Tower']);
 expect(classificationGaps(db.cards).length).toBeLessThanOrEqual(classificationGaps(before.cards).length);
 const ids=new Set(reviewed.map(c=>c.id));
 expect(before.cards.filter(c=>ids.has(c.id)&&c.translationStatus!=='translated')).toHaveLength(19);
 expect(reviewed.every(c=>c.translationStatus==='translated')).toBe(true);
});
