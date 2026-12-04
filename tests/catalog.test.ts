import { describe,it,expect } from 'vitest';
import fs from 'node:fs';
import { DatabaseSchema,type Card } from '../src/schema';
import { normalize,searchScore,selectCards,matchesFilters,groupCards,compareRarity,facetCounts } from '../src/lib/catalog';
import { numericTokens,numbersPreserved,translatedText } from '../src/lib/translation';
import { PreferencesSchema } from '../src/lib/preferences';
import { localizeCombatTerms } from '../scripts/ptbr-terminology';
const db=DatabaseSchema.parse(JSON.parse(fs.readFileSync('public/data/cards.json','utf8')));const base=db.cards.find(c=>c.name==='Green Bomber')!;
const card=(patch:Partial<Card>)=>({...structuredClone(base),...patch});
describe('base real e esquema',()=>{
 it('valida toda a base importada e preserva IDs únicos',()=>{expect(db.cards.length).toBeGreaterThan(600);expect(new Set(db.cards.map(c=>c.id)).size).toBe(db.cards.length)});
 it('exclui carta que a própria fonte declara inexistente no jogo',()=>{expect(db.cards.some(c=>c.name==='Cheese')).toBe(false);expect(db.discovery.excluded.some(c=>c.name==='Cheese')).toBe(true)});
 it('rejeita IDs duplicados',()=>{expect(DatabaseSchema.safeParse({...db,cards:[base,base]}).success).toBe(false)});
 it('não converte raridades acima de MAX_SAFE_INTEGER em number',()=>{expect(db.cards.some(c=>c.stats.some(s=>s.rarity&&/^\d[\d,]+$/.test(s.rarity)&&BigInt(s.rarity.replaceAll(',',''))>BigInt(Number.MAX_SAFE_INTEGER)))).toBe(true)});
 it('não publica traduções com números alterados',()=>{const c=card({obtainment:{en:'Gain 20% for 2 turns',pt:'Ganhe 30% por 2 turnos',status:'translated',sourceHash:'test'}});expect(DatabaseSchema.safeParse({...db,cards:[c]}).success).toBe(false)});
 it('preserva cartas parecidas com identidades diferentes',()=>{const names=['Shadow Knight','Elite Shadow Knight'];const found=db.cards.filter(c=>names.includes(c.name));expect(found).toHaveLength(2);expect(found[0].id).not.toBe(found[1].id)});
});
describe('pesquisa e organização',()=>{
 it('prioriza nome exato sobre parcial',()=>{expect(searchScore(card({name:'Shadow Knight'}),'shadow knight')).toBeGreaterThan(searchScore(card({name:'Elite Shadow Knight'}),'shadow knight'))});
 it('encontra nomes originais, traduções e aliases sem acentos',()=>{const c=card({name:'Blue Slime',namePt:'Gosma azúl',aliases:['Rímuru']});for(const q of ['blue sli','GOSMA AZUL','rimuru'])expect(searchScore(c,q)).toBeGreaterThan(0);expect(normalize('Áção')).toBe('acao')});
 it('tolera pequenos erros e evita busca difusa com termos muito curtos',()=>{expect(searchScore(base,'gren bomber')).toBeGreaterThan(0);expect(searchScore(base,'xy')).toBe(-1)});
 it('combina OR na dimensão e AND entre dimensões',()=>{const c=card({packs:['A'],categories:['Raid','Evento'],type:'support'});expect(matchesFilters(c,{categories:['Raid','Torre'],packs:['A']})).toBe(true);expect(matchesFilters(c,{categories:['Raid','Torre'],packs:['B']})).toBe(false)});
 it('conta carta multicategoria uma vez em cada filtro',()=>{const c=card({categories:['Raid','Evento']});expect(facetCounts([c],'',{},'categories')).toEqual([['Evento',1],['Raid',1]])});
 it('agrupa associações múltiplas e desconhecidas',()=>{expect(groupCards([card({collections:['A','B']}),card({id:'unknown',collections:[]})],'collections').map(([k,c])=>[k,c.length])).toEqual([['A',1],['B',1],['Não informado',1]])});
 it('ordena nomes e raridades com precisão inteira',()=>{expect(compareRarity('99,999,999,999,999,998','99,999,999,999,999,999')).toBe(-1);expect(selectCards([card({name:'Z'}),card({name:'A'})],'',{},'name-asc')[0].name).toBe('A')});
 it('mantém filtros durante a pesquisa',()=>{expect(selectCards([base],'green',{type:['support']},'name-asc')).toHaveLength(0)});
 it('valida preferências persistidas e rejeita dados corrompidos',()=>{expect(PreferencesSchema.safeParse({query:'x',filters:{type:['attack']},sort:'name-desc',group:'events',size:'small',page:2,language:'pt'}).success).toBe(true);expect(PreferencesSchema.safeParse({page:-1}).success).toBe(false)});
});
describe('integridade da tradução',()=>{
 it('compara porcentagens, multiplicadores, quantidades e decimais',()=>{expect(numbersPreserved('20% for 2 turns, 1.5x DMG','20% por 2 turnos, 1.5x dano')).toBe(true);expect(numbersPreserved('20% for 2 turns','20 por 2 turnos')).toBe(false);expect(numericTokens('2.5% 10K 3x')).toEqual(['10K','2.5%','3x'])});
 it('detecta sinais negativos e preserva intervalos percentuais',()=>{expect(numbersPreserved('-20% HP','20% de vida')).toBe(false);expect(numbersPreserved('35%-50% DMG','35% a 50% de dano')).toBe(true);expect(numbersPreserved('+10% health','+10% de vida')).toBe(true)});
 it('aceita decimais em PT-BR e mantém sinais, versões e intervalos',()=>{
  expect(numbersPreserved('Deal 7.5% DMG across 5-10 hits', 'Causa 7,5% de dano em 5 a 10 golpes.')).toBe(true);
  expect(numbersPreserved('Below-50% HP', 'Abaixo de 50% dos PV')).toBe(true);
  expect(numbersPreserved('-7.5% DMG', '7,5% de dano')).toBe(false);
  expect(numbersPreserved('7.5% DMG', '75% de dano')).toBe(false);
  expect(numbersPreserved('Update 6.0.0', 'Atualização 6,0')).toBe(false);
 });
 it('distingue duração de combate de um retorno real',()=>{
  expect(localizeCombatTerms('Every other turn for 3 turns, reflect the attack back.', 'Em todas as outras curvas, para 3 voltas, reflete o ataque de volta.'))
    .toBe('A cada dois turnos, por 3 turnos, reflete o ataque de volta.');
  expect(localizeCombatTerms('For 1 turn, this card enters cooldown.', 'Para 1 volta, este cartão entra em arrefecimento.'))
    .toBe('Por 1 turno, esta carta entra em recarga.');
 });
 it('não apresenta inglês como PT nem um rascunho numericamente inconsistente',()=>{const t={en:'20% damage',pt:null,status:'pending' as const,sourceHash:'x'};expect(translatedText(t,'pt')).toBe(null);expect(translatedText(t,'en')).toBe('20% damage');expect(translatedText({...t,pt:'30% de dano',status:'review'},'pt')).toBe(null)});
});
