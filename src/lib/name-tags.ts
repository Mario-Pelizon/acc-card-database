import { normalize } from './catalog';

const nameTerms = [
  'Ascended', 'Saint', 'shinigami', 'Awakened', 'Fear', 'Tyrant', 'Ghoul',
  'Undead', 'Cyber', 'Princess', 'Demon', 'Giant', 'Oni', 'Blood', 'Hero',
  'Eminence', 'Flame', 'Shadow',
  // Títulos, famílias e descritores que se repetem no catálogo.
  'Admiral', 'Assassin', 'Azure', 'Beast', 'Blade', 'Bull', 'Captain',
  'Celestial', 'Commander', 'Crimson', 'Cursed', 'Deity', 'Deranged', 'Divine',
  'Dragon', 'Emperor', 'Empress', 'Fairy', 'Fiend', 'Fist', 'Golden', 'Golem',
  'Hashira', 'Hunter', 'Ice', 'King', 'Knight', 'Limitless', 'Lord', 'Lunar',
  'Mage', 'Master', 'Monarch', 'Ninja', 'Prince', 'Prodigy', 'Queen', 'Sin',
  'Slayer', 'Soldier', 'Sorcerer', 'Soul', 'Spirit', 'Strategist', 'Sword',
  'Swordsman', 'Thorn', 'Vampire', 'Warrior', 'Witch',
  'Chimera Ant', 'Defense Force', 'Hero of Ten', 'Prideful Prince', 'Way of Destruction',
];
const rules = nameTerms.map(name => ({ name, phrase: ` ${normalize(name)} ` }));
const MIN_CARDS_PER_NAME_TAG = 4;

export function tagsFromName(name: string): string[] {
  // Os espaços nas extremidades do texto normalizado fazem a busca encontrar apenas palavras ou expressões completas.
  const words = ` ${normalize(name)} `;
  return rules.filter(rule => words.includes(rule.phrase)).map(rule => rule.name);
}

export function catalogNameTags(cards: readonly { id: string; name: string }[]): Map<string, string[]> {
  const byCard = new Map(cards.map(card => [card.id, tagsFromName(card.name)]));
  const counts = new Map<string, number>();
  for (const terms of byCard.values()) {
    for (const term of terms) counts.set(term, (counts.get(term) || 0) + 1);
  }
  return new Map([...byCard].map(([id, terms]) => [
    id, terms.filter(term => (counts.get(term) || 0) >= MIN_CARDS_PER_NAME_TAG),
  ]));
}
