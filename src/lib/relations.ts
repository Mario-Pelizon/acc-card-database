import type { Card } from '../schema';
import { normalize } from './catalog';

type Relation = { card: Card; kind: 'Invocação' | 'Transformação' };

export function cardRelations(cards: Card[]) {
  const byName = new Map(cards.map(card => [normalize(card.name), card]));
  const children = new Map<string, Relation[]>();
  const parents = new Map<string, Relation[]>();
  const unresolved = new Set<string>();
  for (const card of cards) {
    const method = card.obtainment.en.match(/\b(summon(?:ed)?|spawned|transformed) by\s+(.+)/i);
    if (!method) {
      if (card.categories.some(value => /^(?:Skill )?Transformed Card$|^Summon(?:ed)? Card$/.test(value))) unresolved.add(card.id);
      continue;
    }
    const kind = method[1].toLowerCase() === 'transformed' ? 'Transformação' : 'Invocação';
    // A habilidade de Ice Queen identifica a invocação, cuja página aponta para si mesma.
    const names = card.id === 'acc-3545' ? ['Ice Queen'] :
      method[2].replace(/[’']s (?:ability|skill)\.?$/i, '').replace(/[.]+$/, '').split(/\s*[,/]\s*/);
    for (const name of names) {
      const base = byName.get(normalize(name));
      if (!base || base.id === card.id) continue;
      children.set(base.id, [...(children.get(base.id) || []), { card, kind }]);
      parents.set(card.id, [...(parents.get(card.id) || []), { card: base, kind }]);
    }
    if (!parents.has(card.id)) unresolved.add(card.id);
  }
  return { children, parents, unresolved };
}
