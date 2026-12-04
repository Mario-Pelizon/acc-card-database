import type { Card } from '../schema';
import { artKey } from './database';
import { bundledAsset } from '../lib/assets';

const storageKey = 'acc:art-failures';
const listeners = new Set<() => void>();
let failures = new Set<string>();
try {
  const saved: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(saved)) failures = new Set(saved.filter(key => typeof key === 'string'));
} catch { /* A sessão atual ainda pode registrar imagens indisponíveis. */ }

export function subscribeToArtFailures(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const artFailures = () => failures;

export function imageKey(card: Card, hasImportedArt: boolean): string | null {
  const image = card.image;
  if (bundledAsset(image?.local)) return image!.local;
  if (image?.file && hasImportedArt) return 'imported:' + artKey(image.file);
  return image?.url || null;
}

export function recordArtResult(key: string | null, loaded: boolean) {
  if (!key || failures.has(key) === !loaded) return;
  if (!loaded && !key.startsWith('imported:') && !navigator.onLine) return;

  failures = new Set(failures);
  if (loaded) failures.delete(key);
  else failures.add(key);
  try { localStorage.setItem(storageKey, JSON.stringify([...failures])); } catch { /* O estado da sessão é suficiente. */ }
  for (const listener of listeners) listener();
}
