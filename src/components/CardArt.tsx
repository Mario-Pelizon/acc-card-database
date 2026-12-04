import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import type { Card } from '../schema';
import { getLocalArt } from '../services/database';
import { bundledAsset } from '../lib/assets';
import { imageKey, recordArtResult } from '../services/art-status';

export function CardArt({ card, large = false }: { card: Card; large?: boolean }) {
  const [local, setLocal] = useState<{ file: string; url: string | null } | null>(null);
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const file = card.image?.file || '';
  useEffect(() => {
    let active = true;
    const load = () => {
      if (file) getLocalArt(file).catch(() => null).then(url => { if (active) setLocal({ file, url }); });
      else setLocal({ file, url: null });
    };
    load(); window.addEventListener('acc:art-updated', load);
    return () => { active = false; window.removeEventListener('acc:art-updated', load); };
  }, [file]);
  const ready = local?.file === file;
  const src = bundledAsset(card.image?.local) || (ready ? local.url || card.image?.url : null);
  const sourceKey = imageKey(card, ready && !!local.url);
  const broken = !!src && brokenSrc === src;
  const loaded = !!src && loadedSrc === src;
  const missing = ready && (!src || broken);
  const placeholder = <div className="art-missing" role={missing ? 'img' : undefined} aria-label={missing ? `Imagem indisponível: ${card.name}` : undefined} aria-hidden={!missing}><ImageOff size={large ? 42 : 28} /><span>{missing ? 'Imagem indisponível' : 'Carregando imagem…'}</span></div>;
  if (!src || broken) return placeholder;
  return <div className="art-render" aria-busy={!loaded}>{!loaded && placeholder}<img key={src} className="card-art" src={src} alt={`Carta ${card.name}`} loading={large ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer" onLoad={() => {
    setLoadedSrc(src);
    recordArtResult(sourceKey, true);
  }} onError={() => {
    setBrokenSrc(src);
    recordArtResult(sourceKey, false);
  }} /></div>;
}
