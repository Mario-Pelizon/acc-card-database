import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { BookOpenCheck, CheckCheck, ClipboardCheck, FileQuestion, ImageOff, Languages, ListFilter, Search, ShieldAlert } from 'lucide-react';
import type { Card } from '../schema';
import { selectCards } from '../lib/catalog';
import {classificationGaps} from '../lib/hierarchy';
import { CardArt } from './CardArt';
import { artKey, getImportedArtKeys } from '../services/database';
import { artFailures, imageKey, subscribeToArtFailures } from '../services/art-status';

export type PendingKind = 'translation' | 'source' | 'unresolved' | 'classification' | 'image';
export function PendingCenter({ cards, query, kind, onKind, onOpen }: { cards: Card[]; query: string; kind: PendingKind; onKind: (kind: PendingKind) => void; onOpen: (card: Card, scope: Card[]) => void }) {
  const [limit, setLimit] = useState(24);
  const [importedKeys, setImportedKeys] = useState<Set<string> | null>(null);
  const failures = useSyncExternalStore(subscribeToArtFailures, artFailures);
  useEffect(() => {
    let request = 0;
    const refresh = async () => {
      const attempt = ++request;
      const keys = await getImportedArtKeys().catch(() => new Set<string>());
      if (attempt === request) setImportedKeys(keys);
    };
    void refresh();
    window.addEventListener('acc:art-updated', refresh);
    return () => {
      request++;
      window.removeEventListener('acc:art-updated', refresh);
    };
  }, []);

  const missingArt = useMemo(() => {
    const reasons = new Map<string, string>();
    if (!importedKeys) return reasons;
    for (const card of cards) {
      const hasImport = !!card.image?.file && importedKeys.has(artKey(card.image.file));
      const key = imageKey(card, hasImport);
      if (!key) reasons.set(card.id, 'Nenhuma arte cadastrada');
      else if (failures.has(key)) reasons.set(card.id, 'A arte não carregou neste navegador');
    }
    return reasons;
  }, [cards, failures, importedKeys]);
  const translations = cards.filter(c => c.translationStatus !== 'translated');
  const sources = cards.filter(c => c.issues.length > 0);
  const unresolved = cards.filter(c => !c.obtainment.en && c.abilities.length === 0);
  const tabs = [
    { id: 'translation', icon: Languages, title: 'Traduções', cards: translations, detail: 'Rascunhos e textos em revisão', tone: 'violet', status: 'Em revisão',
      note: 'Rascunhos automáticos não contam como traduções concluídas. Consulte o original em EN na ficha de cada carta.' },
    { id: 'source', icon: ShieldAlert, title: 'Revisão de fonte', cards: sources, detail: 'Lacunas e divergências documentadas', tone: 'amber', status: 'Conferir fonte',
      note: 'Os valores originais são preservados quando a Wiki apresenta informações diferentes ou incompletas.' },
    { id: 'unresolved', icon: FileQuestion, title: 'Páginas ausentes', cards: unresolved, detail: 'Cartas documentadas apenas no índice', tone: 'cyan', status: 'Só no índice',
      note: 'Estes registros mantêm apenas as informações encontradas no índice da Wiki, sem preencher campos por suposição.' },
    { id: 'classification', icon: ListFilter, title: 'Não classificados', cards: classificationGaps(cards), detail: 'Subdivisão ainda não documentada', tone: 'cyan', status: 'Não classificado',
      note: 'A categoria é conhecida, mas a subdivisão não está identificada na base.' },
    { id: 'image', icon: ImageOff, title: 'Sem imagem', cards: cards.filter(card => missingArt.has(card.id)), detail: 'Artes ausentes ou com falha', tone: 'amber', status: 'Sem imagem',
      note: 'Inclui cartas sem arte cadastrada e imagens que falharam ao abrir neste navegador. Se a arte carregar ou você importar uma imagem local válida, a pendência é resolvida.' },
  ] as const;
  const activeTab = tabs.find(tab => tab.id === kind)!;
  const visible = selectCards(activeTab.cards, query, {}, 'name-asc');
  const checkingArt = kind === 'image' && importedKeys === null;

  function description(card: Card) {
    if (kind === 'image') return missingArt.get(card.id);
    if (kind === 'translation') return card.translationStatus === 'review' ? 'Tradução preparada · revisão semântica pendente' : 'Texto aguardando tradução ou revisão';
    if (kind === 'classification') return 'Subdivisão não identificada nas relações documentadas';
    return card.issues[0] || 'Página individual não localizada';
  }

  function select(kind: PendingKind) { onKind(kind); setLimit(24); }
  return <div className="pending-view view-enter"><div className="view-breadcrumb"><ClipboardCheck size={14} /><span>Biblioteca</span><span>/</span><strong>Pendências</strong><span className="edition-label">INTEGRIDADE DO CATÁLOGO</span></div><div className="pending-heading"><div><p className="eyebrow">TRANSPARÊNCIA EM CADA CARTA</p><h1>Um catálogo em evolução<span>.</span></h1><p className="intro">Acompanhe o que está pronto e o que ainda precisa de revisão.</p></div><span className="pending-heading-icon"><ClipboardCheck size={39} strokeWidth={1.2} /></span></div>
    <div className="pending-summary">{tabs.map(({ id, icon: Icon, title, cards, detail, tone }) => <button className={`pending-summary-card glass-panel tone-${tone} ${kind === id ? 'selected' : ''}`} key={id} onClick={() => select(id)} aria-pressed={kind === id}><span className="summary-top"><span className="category-icon"><Icon size={24} strokeWidth={1.5} /></span>{kind === id && <span className="selected-label">Selecionado</span>}</span><strong className="summary-value">{id === 'image' && !importedKeys ? '…' : cards.length}</strong><span className="summary-title">{title}</span><span className="summary-description">{detail}</span></button>)}</div>
    <section className="pending-list-panel glass-panel"><div className="pending-list-heading"><div><ListFilter size={18} /><h2>{activeTab.title}</h2><span className="count-pill">{visible.length}</span></div></div><div className="pending-note"><BookOpenCheck size={17} /><p>{activeTab.note}</p></div>
      <div className="pending-list">{visible.slice(0, limit).map(card => <button className="pending-item" key={card.id} onClick={() => onOpen(card, visible)} aria-label={`Revisar ${card.name}`}><span className="pending-art"><CardArt card={card} /></span><span className="pending-item-copy"><strong>{card.name}</strong><span>{description(card)}</span></span><span className={`pending-status ${kind}`}><span />{activeTab.status}</span><span className="pending-open">Abrir ficha</span></button>)}</div>
      {checkingArt ? <div className="empty-state" role="status">Conferindo artes locais…</div>
        : !visible.length && <div className="empty-state"><Search size={32} /><h3>Nenhuma pendência encontrada</h3><p>Tente outro nome ou selecione outra categoria de revisão.</p></div>}
      {visible.length > limit && <div className="pending-load-more"><button className="button" onClick={() => setLimit(n => n + 24)}>Mostrar mais {Math.min(24, visible.length - limit)} cartas</button><span>{Math.min(limit, visible.length)} de {visible.length}</span></div>}
    </section><div className="integrity-footer"><CheckCheck size={17} /><span>{cards.filter(c => c.translationStatus === 'translated').length} cartas completamente traduzidas. Cada estado reflete os dados locais.</span></div>
  </div>;
}
