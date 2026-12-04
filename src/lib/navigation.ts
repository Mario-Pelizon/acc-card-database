export type View = 'explore' | 'album' | 'pending';
export function viewFromHash(): View {
  const value = window.location.hash.slice(1);
  return value === 'album' || value === 'pending' ? value : 'explore';
}
