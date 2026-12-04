import { DatabaseSchema, type Translation } from '../src/schema';
import { numbersPreserved } from '../src/lib/translation';
import { hash, type Memory } from './parser';
import { localizeCombatTerms } from './ptbr-terminology';
import { reviewedEffects, reviewedSourceHashes } from './reviewed-combat-pt';
import { readJson, writeJson, commitDatabase } from './storage';
import { makeReport } from './report';

const databaseFile = 'public/data/cards.json';
const db = DatabaseSchema.parse(await readJson(databaseFile, null));
const reviewedFile = 'data/translations.json';
const draftsFile = 'data/translation-drafts.json';
const reviewed = await readJson<Memory>(reviewedFile, {});
const drafts = await readJson<Memory>(draftsFile, {});
const ambiguousSource = new Set(['acc-4801', 'acc-4747', 'acc-3306', 'acc-3539']);
const all = new Set<string>();
const changed = new Set<string>();
const termEdits = new Set<string>();
const direct = new Set<string>();
const obtainmentEdits = new Set<string>();
const discrepancies = new Set<string>();
const before = { reviewed: db.cards.filter(card => card.translationStatus === 'translated').length };
const readable = (text: Translation) => text.pt !== null && numbersPreserved(text.en, text.pt);
const then = db.cards.flatMap(card => card.abilities).filter(a => !readable(a.effect)).length;

for (const card of db.cards) {
  const fields = [card.obtainment, card.notes, ...card.abilities.flatMap(a => [a.name, a.effect]),
    ...(card.verification?.markers.map(marker => marker.text) || [])];
  for (const text of fields) if (text.en) all.add(text.sourceHash);

  const obtainment = card.obtainment;
  if (obtainment.pt && obtainment.status === 'translated') {
    const method = obtainment.en.replace(/\s+/g, ' ').trim();
    const pack = method.match(/^Rollable while equipping (.+?)\.?$/i)?.[1];
    let pt = obtainment.pt;
    if (pack) pt = `Disponível por sorteio enquanto o pacote ${pack} estiver equipado.`;
    else if (/^Rollable via Crafting Unlock Roll Access from obtain raid items in The Raid Shop NPC(?: From The Raid Shop NPC)?$/i.test(method)) {
      pt = 'Desbloqueie o sorteio fabricando a carta com itens de incursão no NPC The Raid Shop.';
    } else if (/^\d+(?:\.\d+)+ Dungeon event,/i.test(method)) {
      pt = pt.replace('Evento de dungeon', 'Evento de masmorra');
    }
    if (pt !== obtainment.pt && numbersPreserved(obtainment.en, pt)) {
      obtainment.pt = pt;
      changed.add(card.id);
      obtainmentEdits.add(card.id);
      reviewed[hash(obtainment.en)] = { en: obtainment.en, pt, reviewed: true, localizationReview: true };
    }
  }

  // Estas descrições são mantidas separadamente com base nas capturas da versão 11.0.3 do jogo.
  if (card.verification?.effectAsset) continue;

  for (const [index, ability] of card.abilities.entries()) {
    const text = ability.effect;
    if (!text.en || !text.pt) continue;
    const written = index === 0 && reviewedSourceHashes[card.id] === hash(text.en) ? reviewedEffects[card.id] : undefined;
    const next = written ?? localizeCombatTerms(text.en, text.pt);
    if (!numbersPreserved(text.en, next)) {
      if (written || readable(text)) throw new Error(`Valor alterado durante a revisão: ${card.name}`);
      discrepancies.add(card.id);
      continue;
    }

    const previousStatus = text.status;
    // Ajustar o vocabulário de um rascunho automático não substitui a revisão da tradução.
    const reviewedFromSource = Boolean(written) && !ambiguousSource.has(card.id);
    const state = reviewedFromSource ? 'translated' : text.status;
    if (written) direct.add(card.id);
    if (next === text.pt && state === previousStatus) continue;
    text.pt = next;
    text.status = state;
    changed.add(card.id);
    if (!written) termEdits.add(card.id);
    const key = hash(text.en);
    if (state === 'translated') reviewed[key] = { en: text.en, pt: next, reviewed: true, localizationReview: true };
    else drafts[key] = { ...drafts[key], en: text.en, pt: next, reviewed: false, localizationReview: true };
  }

  const notes = card.notes;
  if (notes.en && notes.pt && notes.status === 'translated') {
    const pt = notes.pt
      .replace('Forte causador de dano principal', 'Fonte principal de dano elevado')
      .replace('Suporte de dano de sangramento', 'Suporte para dano de sangramento')
      .replace('modo raid', 'modo de incursão');
    if (pt !== notes.pt && numbersPreserved(notes.en, pt)) {
      notes.pt = pt;
      changed.add(card.id);
      reviewed[hash(notes.en)] = { en: notes.en, pt, reviewed: true, localizationReview: true };
    }
  }

  card.translationStatus = card.abilities.length && fields.every(text => !text.en || text.status === 'translated')
    ? 'translated' : fields.some(text => text.status === 'review') ? 'review' : 'pending';
}

const after = {
  reviewed: db.cards.filter(card => card.translationStatus === 'translated').length,
  pending: db.cards.filter(card => card.translationStatus !== 'translated').length,
  unusableEffects: db.cards.flatMap(card => card.abilities).filter(a => !readable(a.effect)).length,
};
const result = {
  cards: db.cards.length, sourceTexts: all.size, directlyReviewedAbilities: direct.size, terminologyEdits: termEdits.size,
  changedCards: changed.size, obtainmentEdits: obtainmentEdits.size, unusableEffectsBefore: then, before, after,
  ambiguousSources: db.cards.filter(card => ambiguousSource.has(card.id)).map(card => card.name),
  unresolvedNumericDiscrepancies: db.cards.filter(card => discrepancies.has(card.id)).map(card => card.name),
};
if (!process.argv.includes('--write')) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}
if (changed.size) {
  const now = new Date().toISOString();
  db.generatedAt = now;
  for (const card of db.cards) if (changed.has(card.id)) card.updatedAt = now;
  db.history = [...db.history.slice(-29), {
    at: now, added: 0, changed: changed.size, retained: db.cards.length,
    summary: 'Revisão de inglês para PT-BR: termos de combate, números e descrições de habilidades.',
  }];
  DatabaseSchema.parse(db);
  await writeJson(reviewedFile, reviewed);
  await writeJson(draftsFile, drafts);
  await commitDatabase(databaseFile, db, { backupDir: 'data/backups' });
}
const queue = new Map<string, { hash: string; en: string; pt: string | null; cards: string[]; field: string }>();
for (const card of db.cards) {
  const fields: [string, Translation][] = [['obtainment', card.obtainment], ['notes', card.notes],
    ...card.abilities.flatMap(a => [['abilityName', a.name], ['effect', a.effect]] as [string, Translation][])];
  for (const [field, text] of fields) {
    if (!text.en || text.status === 'translated') continue;
    const key = hash(text.en);
    if (queue.has(key)) queue.get(key)!.cards.push(card.name);
    else queue.set(key, { hash: key, en: text.en, pt: text.pt, cards: [card.name], field });
  }
}
await writeJson('data/translation-queue.json', [...queue.values()]);
const validation = makeReport(db);
await writeJson('reports/validation.json', validation);
await writeJson('public/data/report.json', validation);
await writeJson('reports/ptbr-localization.json', result);
console.log(JSON.stringify(result, null, 2));
