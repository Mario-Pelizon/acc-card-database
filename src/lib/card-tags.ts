import { bundledAsset } from './assets';
import type { Card } from '../schema';
import { label } from '../labels';
import { normalize } from './catalog';
import { associations } from './hierarchy';
import { moonIcon } from './moons';

export type TagKind = 'type' | 'category' | 'moon' | 'phase' | 'event' | 'pack' | 'anime' | 'name' | 'extra' | 'custom';
export type Tag = { kind: TagKind; name: string; icon?: string };
type Edit = { added: Tag[]; removed: string[] };
export type TagEdits = Record<string, Edit>;

const icon = (name: string) => bundledAsset('/manual_assets/filter_icons/' + name + '.webp');
export const categoryTags: Tag[] = [
  { kind: 'category', name: 'Luas', icon: icon('moons') },
  { kind: 'category', name: 'Cartas de fase', icon: icon('story') },
  { kind: 'category', name: 'Eventos', icon: icon('events') },
  { kind: 'category', name: 'Pacotes', icon: icon('packs') },
  { kind: 'category', name: 'Limitadas', icon: icon('limited') },
  { kind: 'category', name: 'Comuns', icon: icon('common') },
];
export const kindLabels: Record<TagKind, string> = {
  type: 'Tipo', category: 'Categoria', moon: 'Luas', phase: 'Fases', event: 'Eventos',
  pack: 'Pacotes', anime: 'Anime', name: 'Termos do nome', extra: 'Outras tags', custom: 'Personalizadas',
};
export const tagKey = (tag: Tag) => tag.kind + ':' + normalize(tag.name);
export const uniqueTags = (tags: Tag[]) => [...new Map(tags.map(tag => [tagKey(tag), tag])).values()];
export const typeTags: Tag[] = [
  { kind: 'type', name: 'Cartas de ataque' }, { kind: 'type', name: 'Cartas de suporte' },
];
export const childKinds: Partial<Record<string, TagKind>> = {
  Luas: 'moon', 'Cartas de fase': 'phase', Eventos: 'event', Pacotes: 'pack',
};
const phaseRules = [
  [/^Boss Cards?$|Story Mode/, 'História', 'story'],
  [/Raid/, 'Raids', 'raid'],
  [/Dungeon.*Craftable/, 'Dungeons', 'dungeon'],
  [/Tower/, 'Torres', 'tower'],
  [/Invasion.*Craftable/, 'Invasões', 'invasion'],
] as const;
const eventIcons: Record<string, string> = {
  'Halloween Event': 'halloween', 'Cyberpunk Event': 'cyberpunk',
  'World Boss Event': 'events', 'Guild Boss Event': 'guild',
};
const cleanEvent = (name: string) => name === 'Christmas' ? '2025 Christmas Event' : name;
export function defaultTags(card: Card, nameTerms: string[]): Tag[] {
  const tags: Tag[] = [];
  if (card.type !== 'other') tags.push(typeTags[card.type === 'attack' ? 0 : 1]);
  const categories = card.categories;
  const hasCategory = (pattern: RegExp) => categories.some(value => pattern.test(value));
  const addCategory = (name: string) => tags.push(categoryTags.find(tag => tag.name === name)!);
  const moons = [
    ...associations(card, 'moons'),
    ...categories.flatMap(category => {
      const match = category.match(/^Limited-Time (.+ Moon) Cycle Card/);
      return match ? [match[1]] : category.includes('Halloween Moon') ? ['Halloween Moon'] : [];
    }),
  ];
  if (moons.length || hasCategory(/Moon Cycle/)) addCategory('Luas');
  tags.push(...moons.map(name => ({ kind: 'moon' as const, name, icon: moonIcon(name) || icon('moons') })));
  const phases = phaseRules.filter(([pattern]) => hasCategory(pattern));
  if (phases.length) addCategory('Cartas de fase');
  for (const [, name, graphic] of phases) tags.push({ kind: 'phase', name, icon: icon(graphic) });
  const method = card.obtainment.en;
  const events = [
    ...card.events.map(cleanEvent),
    ...['World Boss Event', 'Halloween Event', 'Easter Event'].filter(name =>
      method.toLowerCase().includes(name.toLowerCase())),
  ];
  if (events.length || hasCategory(/Event Card/) || /\bEvent\b/i.test(method)) addCategory('Eventos');
  tags.push(...events.map(name => ({ kind: 'event' as const, name, icon: eventIcons[name] ? icon(eventIcons[name]) : undefined })));
  if (card.packs.length || hasCategory(/Pack-Specific/)) addCategory('Pacotes');
  tags.push(...card.packs.map(name => ({ kind: 'pack' as const, name })));
  if (card.verification?.limited || hasCategory(/Limited/) || /^Limited\b/i.test(card.obtainment.en)) addCategory('Limitadas');
  if (hasCategory(/^Regular (?:Support )?Cards$/)) addCategory('Comuns');
  if (hasCategory(/Battle Pass/)) tags.push({ kind: 'extra', name: 'Passe de batalha', icon: icon('pass') });
  if (hasCategory(/Banner/)) tags.push({ kind: 'extra', name: 'Banners', icon: icon('shop') });
  if (hasCategory(/Character Quests/)) tags.push({ kind: 'extra', name: 'Missões de personagem' });
  tags.push(...card.collections.filter(name => name !== 'Battle Towers').map(name => ({ kind: 'extra' as const, name })));
  tags.push(...card.seasons.map(season => ({
    kind: 'extra' as const, name: `${label(season.kind)} · ${season.name}`,
    icon: season.kind === 'competitive' ? icon('ranked') : undefined,
  })));
  // O registro local de atualizações descreve Outlaw Pack como um pacote com nove cartas de One Piece.
  const onePiece = card.packs.includes('Outlaw Pack') ||
    (card.verification?.cardAsset && card.verification.update.includes('War of the Seas'));
  const franchises = onePiece
    ? [...card.franchises, 'One Piece'] : card.franchises;
  tags.push(...franchises.map(name => ({ kind: 'anime' as const, name })));
  tags.push(...nameTerms.map(name => ({ kind: 'name' as const, name })));
  return uniqueTags(tags);
}

export function cardTags(card: Card, edits: TagEdits, nameTerms: string[]): Tag[] {
  const edit = edits[card.id];
  const original = defaultTags(card, nameTerms);
  return edit ? uniqueTags([...original.filter(tag => !edit.removed.includes(tagKey(tag))), ...edit.added]) : original;
}

export function editTags(edits: TagEdits, card: Card, tags: Tag[], nameTerms: string[]): TagEdits {
  const original = defaultTags(card, nameTerms);
  const keys = new Set(tags.map(tagKey));
  const defaults = new Set(original.map(tagKey));
  const added = tags.filter(tag => !defaults.has(tagKey(tag)));
  const removed = original.map(tagKey).filter(key => !keys.has(key));
  const next = { ...edits };
  if (added.length || removed.length) next[card.id] = { added, removed };
  else delete next[card.id];
  return next;
}

export const tagStorageKey = 'acc:card-tags';
export function loadTagEdits(): TagEdits {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(tagStorageKey) || '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, edit]) =>
      edit && Array.isArray(edit.added) && Array.isArray(edit.removed) &&
      edit.added.every((tag: Tag | null) => tag && Object.hasOwn(kindLabels, tag.kind) && typeof tag.name === 'string') &&
      edit.removed.every((key: unknown) => typeof key === 'string')));
  } catch { return {}; }
}
