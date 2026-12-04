import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, Settings, RefreshCw, ChevronLeft, ChevronRight, ChevronDown, X, Layers, Grid2X2, Upload, Download, Database, ExternalLink, Info, WifiOff, LoaderCircle } from 'lucide-react';
import { parseDatabase, type Database as CardDatabase, type Card } from './schema';
import { fetchDatabase, getLocalDatabase, saveLocalDatabase, clearLocalDatabase, downloadDatabase, importArt } from './services/database';
import { defaults, loadPreferences, type Preferences } from './lib/preferences';
import { selectCards, type Sort } from './lib/catalog';
import { CardArt } from './components/CardArt';
import { CardDetail } from './components/CardDetail';
import { Dialog } from './components/Dialog';
import { PendingCenter, type PendingKind } from './components/PendingCenter';
import { TagFilters, TagGraphic } from './components/TagFilters';
import { categoryTags, cardTags, childKinds, editTags, loadTagEdits, tagKey, tagStorageKey, typeTags, uniqueTags, type Tag } from './lib/card-tags';
import { cardRelations } from './lib/relations';
import { moonOrder } from './lib/moons';
import { catalogNameTags } from './lib/name-tags';

const PAGE_SIZE = 60;
const isPending = () => location.hash === '#pending';
const kindOf = (key: string) => key.split(':')[0];

function initialPreferences(): Preferences {
  const prefs = loadPreferences();
  if (prefs.tagFilters) return prefs;
  const old = prefs.filters;
  const tags: Tag[] = [];
  const type = old.type?.[0];
  if (type === 'attack' || type === 'support') tags.push(typeTags[type === 'attack' ? 0 : 1]);
  const category = old.categories?.[0] || '';
  const match = /Moon/.test(category) ? 'Luas' : /Event/.test(category) ? 'Eventos'
    : /Pack/.test(category) ? 'Pacotes' : /Boss|Story|Dungeon|Tower|Raid/.test(category) ? 'Cartas de fase'
    : /Regular/.test(category) ? 'Comuns' : '';
  const parent = categoryTags.find(tag => tag.name === match);
  if (parent) tags.push(parent);
  if (old.collections?.[0]) tags.push({ kind: 'extra', name: old.collections[0] });
  if (old.franchises?.[0]) tags.push({ kind: 'anime', name: old.franchises[0] });
  if (old.packs?.[0]) tags.push({ kind: 'pack', name: old.packs[0] });
  if (old.events?.[0]) tags.push({ kind: 'event', name: old.events[0] });
  return { ...prefs, tagFilters: tags.map(tagKey), filters: {} };
}

export default function App() {
  const [pending, setPending] = useState(isPending);
  const [pendingKind, setPendingKind] = useState<PendingKind>('translation');
  const [pendingQuery, setPendingQuery] = useState('');
  const [detailIds, setDetailIds] = useState<string[] | null>(null);
  const [db, setDb] = useState<CardDatabase | null>(null);
  const [prefs, setPrefs] = useState(initialPreferences);
  const [edits, setEdits] = useState(loadTagEdits);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [service, setService] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [local, setLocal] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [status, setStatus] = useState('');
  const artInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void (async () => {
      try {
        const saved = await getLocalDatabase().catch(() => null);
        setLocal(!!saved);
        setDb(saved || await fetchDatabase());
      } catch (e) { setError(String(e)); }
    })();
    fetch('/api/status').then(response => response.ok ? response.json() : null)
      .then(result => setService(!!result?.available)).catch(() => {});
    const syncOnline = () => setOnline(navigator.onLine);
    const syncPage = () => setPending(isPending());
    const focusSearch = (event: KeyboardEvent) => {
      if (event.key === '/' && !document.querySelector('[role=dialog]') && !(event.target as HTMLElement).matches('input,textarea,select')) {
        event.preventDefault();
        searchInput.current?.focus();
      }
    };
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    window.addEventListener('hashchange', syncPage);
    window.addEventListener('keydown', focusSearch);
    if (location.hash === '#explore') history.replaceState(null, '', '#album');
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
      window.removeEventListener('hashchange', syncPage);
      window.removeEventListener('keydown', focusSearch);
    };
  }, []);
  useEffect(() => { try { localStorage.setItem('acc:preferences', JSON.stringify(prefs)); } catch { /* Salvar as preferências é opcional. */ } }, [prefs]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 7000);
    return () => clearTimeout(timer);
  }, [notice]);

  const change = (patch: Partial<Preferences>) => setPrefs(previous => ({ ...previous, ...patch, page: patch.page ?? 1 }));
  const clear = () => change({ query: '', filters: {}, tagFilters: [] });
  const goPage = (next: boolean) => {
    setPending(next);
    location.hash = next ? 'pending' : 'album';
    window.scrollTo(0, 0);
  };
  const relations = useMemo(() => cardRelations(db?.cards || []), [db]);
  const byId = useMemo(() => new Map((db?.cards || []).map(card => [card.id, card])), [db]);
  const nameTags = useMemo(() => catalogNameTags(db?.cards || []), [db]);
  const allTags = useMemo(() => new Map((db?.cards || []).map(card => [
    card.id, cardTags(card, edits, nameTags.get(card.id) || []),
  ])), [db, edits, nameTags]);
  const availableTags = useMemo(() => uniqueTags([...typeTags, ...categoryTags, ...[...allTags.values()].flat()])
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true })), [allTags]);
  const tagFilters = useMemo(() => {
    const keys = new Set(availableTags.map(tagKey));
    return (prefs.tagFilters || []).filter(key => keys.has(key));
  }, [availableTags, prefs.tagFilters]);
  const topLevelCards = useMemo(() => (db?.cards || []).filter(card => !relations.parents.has(card.id)), [db, relations]);
  const galleryTags = useMemo(() => new Map(topLevelCards.map(card => {
    const dependentTags = (relations.children.get(card.id) || []).flatMap(item => allTags.get(item.card.id) || []);
    return [card.id, uniqueTags([...(allTags.get(card.id) || []), ...dependentTags.filter(tag => tag.kind !== 'type')])];
  })), [allTags, relations, topLevelCards]);
  const typeKey = tagFilters.find(key => key.startsWith('type:'));
  const counts = useMemo(() => {
    const result = new Map<string, number>();
    for (const card of topLevelCards) {
      const keys = (galleryTags.get(card.id) || []).map(tagKey);
      if (typeKey && !keys.includes(typeKey)) continue;
      for (const key of keys) result.set(key, (result.get(key) || 0) + 1);
    }
    return result;
  }, [galleryTags, topLevelCards, typeKey]);
  const cards = useMemo(() => {
    const visibleCards = topLevelCards.filter(card => {
      const keys = (galleryTags.get(card.id) || []).map(tagKey);
      return tagFilters.every(key => keys.includes(key));
    });
    if (!prefs.query.trim()) return selectCards(visibleCards, '', {}, prefs.sort);
    const visibleIds = new Set(visibleCards.map(card => card.id));
    const matched = selectCards(db?.cards || [], prefs.query, {}, prefs.sort);
    const results = matched.flatMap(card => relations.parents.get(card.id)?.map(item => item.card) || [card]);
    return [...new Map(results.filter(card => visibleIds.has(card.id)).map(card => [card.id, card])).values()];
  }, [db, topLevelCards, galleryTags, prefs.query, prefs.sort, relations, tagFilters]);
  const pages = Math.max(1, Math.ceil(cards.length / PAGE_SIZE));
  const page = Math.min(prefs.page, pages);
  const detailCards = useMemo(() => detailIds ? detailIds.flatMap(id => byId.get(id) || []) : cards, [detailIds, byId, cards]);
  const index = detailCards.findIndex(card => card.id === selected);
  const current = selected ? byId.get(selected) : undefined;
  const navigate = useCallback((delta: number) => {
    setSelected(previous => {
      const i = detailCards.findIndex(card => card.id === previous);
      return detailCards[i + delta]?.id || previous;
    });
  }, [detailCards]);
  const openCard = (card: Card, scope?: Card[]) => {
    setDetailIds(scope ? scope.map(item => item.id) : null);
    setSelected(card.id);
  };
  const openRelated = (related: Card) => {
    const parents = relations.parents.get(related.id);
    const base = parents?.find(item => item.card.id === current?.id)?.card || parents?.[0]?.card || related;
    openCard(related, [base, ...(relations.children.get(base.id) || []).map(item => item.card)]);
  };

  function pickTag(tag: Tag, fromCard = false) {
    const key = tagKey(tag);
    const dependentKinds = Object.values(childKinds);
    const next = fromCard && pending ? [] : tagFilters.filter(value =>
      kindOf(value) !== tag.kind && (tag.kind !== 'category' || !dependentKinds.some(kind => kindOf(value) === kind)));
    if (fromCard || !tagFilters.includes(key)) {
      const parent = categoryTags.find(item => childKinds[item.name] === tag.kind);
      if (parent && !next.includes(tagKey(parent))) {
        const existingParent = next.findIndex(value => kindOf(value) === 'category');
        if (existingParent >= 0) next.splice(existingParent, 1);
        next.push(tagKey(parent));
      }
      next.push(key);
    }
    change(fromCard ? { tagFilters: next, query: '' } : { tagFilters: next });
    if (fromCard) {
      setSelected(null);
      goPage(false);
    }
  }

  function saveTags(card: Card, tags: Tag[]) {
    const next = editTags(edits, card, tags, nameTags.get(card.id) || []);
    try { localStorage.setItem(tagStorageKey, JSON.stringify(next)); }
    catch { return false; }
    setEdits(next);
    setNotice('Tags salvas.');
    return true;
  }

  const moonGroups = tagFilters.includes(tagKey(categoryTags[0])) && !tagFilters.some(key => key.startsWith('moon:'))
    ? [...moonOrder, ...availableTags.filter(tag => tag.kind === 'moon' && !moonOrder.includes(tag.name)).map(tag => tag.name), ''].map(name => {
      const items = cards.filter(card => {
        const moons = galleryTags.get(card.id)?.filter(tag => tag.kind === 'moon') || [];
        return name ? moons.some(tag => tag.name === name) : moons.length === 0;
      });
      return { name, items };
    }).filter(group => group.items.length) : [];
  const tile = (card: Card, scope?: Card[]) => <CardTile key={card.id} card={card} typeTag={allTags.get(card.id)?.find(tag => tag.kind === 'type')} selected={selected === card.id} onClick={() => openCard(card, scope)} />;
  const searchValue = pending ? pendingQuery : prefs.query;
  const showPagination = !error && moonGroups.length === 0 && pages > 1;
  const pagination = { page, pages, count: cards.length, onPage: (next: number) => change({ page: next }) };
 async function update(){if(!service){setSettings(true);setNotice('Importe uma base JSON validada para atualizar esta versão estática.');return}setUpdating(true);setStatus('Consultando a Wiki oficial…');try{const r=await fetch('/api/update',{method:'POST'});if(!r.ok)throw new Error((await r.json()).error||'Não foi possível iniciar a atualização.');let complete=false;while(!complete){await new Promise(r=>setTimeout(r,1200));const state=await(await fetch('/api/status')).json();setStatus(state.message||'Importando dados…');if(!state.running){complete=true;if(state.error)throw new Error(state.error);const next=await fetchDatabase();await clearLocalDatabase();setLocal(false);setDb(next);setNotice('Base atualizada e validada.')}}}catch(e){setNotice('Atualização não concluída. A base anterior foi preservada. '+String(e))}finally{setUpdating(false);setStatus('')}}
 async function importFile(file:File){try{if(file.size>20*1024*1024)throw new Error('Limite de 20 MB por base.');const parsed=parseDatabase(JSON.parse(await file.text()));await saveLocalDatabase(parsed);setDb(parsed);setLocal(true);setNotice(`Base validada: ${parsed.cards.length} cartas importadas neste navegador.`);setSettings(false);change({page:1})}catch(e){setNotice('JSON rejeitado; base anterior preservada. '+String(e).slice(0,220))}}
  return <div className="app simple-catalog">
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#album" onClick={event => { event.preventDefault(); goPage(false); clear(); }} aria-label="Anime Card Clash início">
          <span className="brand-mark"><Layers size={23} /></span><strong>ANIME CARD CLASH</strong>
        </a>
        <div className="global-search"><Search size={19} />
          <input ref={searchInput} aria-label="Pesquisar cartas" placeholder="Pesquisar cartas…" value={searchValue} onChange={event => {
            if (pending) setPendingQuery(event.target.value);
            else change({ query: event.target.value });
          }} />
          {searchValue && <button className="icon-button" aria-label="Limpar pesquisa" onClick={() => pending ? setPendingQuery('') : change({ query: '' })}><X size={16} /></button>}
        </div>
        <div className="top-actions">
          {!online && <span className="offline"><WifiOff size={16} /> Offline</span>}
          <button className="button update-button" onClick={update} disabled={updating} aria-label={updating ? 'Atualizando…' : 'Atualizar base'}>
            <RefreshCw className={updating ? 'spin' : ''} size={16} /><span>{updating ? 'Atualizando…' : 'Atualizar base'}</span>
          </button>
          <button className="icon-button settings-button" aria-label="Configurações" onClick={() => setSettings(true)}><Settings size={20} /></button>
        </div>
      </header>
      <main className="catalog-main">
        {pending && db ? <>
          <button className="button" onClick={() => goPage(false)}><ChevronLeft size={17} />Voltar ao catálogo</button>
          <PendingCenter cards={db.cards} query={pendingQuery} kind={pendingKind} onKind={setPendingKind} onOpen={openCard} />
        </> : <>
          <TagFilters tags={availableTags} selected={tagFilters} counts={counts} onPick={pickTag}
            onClearType={() => change({ tagFilters: tagFilters.filter(key => !key.startsWith('type:')) })} />
          <div className="album-surface glass-panel">
            <div className="album-toolbar">
              <h1 className="catalog-result-title">Cartas <span>{cards.length}</span></h1>
              <div className="view-controls">
                <SelectControl label="Ordenar" value={prefs.sort} onChange={v => change({ sort: v as Sort })} options={[['name-asc','Nome: A–Z'],['name-desc','Nome: Z–A'],['rarity-desc','Maior raridade'],['rarity-asc','Menor raridade'],['collection','Coleção'],['newest','Mais recentes']]} />
                <div className="grid-sizes" aria-label="Tamanho das cartas">{(['small','medium','large'] as const).map((size,i) =>
                  <button key={size} aria-label={'Cartas '+['pequenas','médias','grandes'][i]} aria-pressed={prefs.size===size} onClick={() => change({size,page})}><Grid2X2 size={13+i*3}/></button>)}</div>
              </div>
            </div>
            {(prefs.query || tagFilters.length > 0) && <div className="active-filters">
              {prefs.query && <button onClick={() => change({ query: '' })}>Busca: {prefs.query}<X size={13}/></button>}
              {availableTags.filter(tag => tagFilters.includes(tagKey(tag))).map(tag =>
                <button key={tagKey(tag)} onClick={() => pickTag(tag)} aria-label={'Limpar filtro '+tag.name}>{tag.name}<X size={13}/></button>)}
              <button className="clear-filters" onClick={clear}>Limpar tudo</button>
            </div>}
            {showPagination && <CatalogPagination {...pagination} position="top" />}
            {error ? <div className="empty-state"><Database size={36}/><h3>Não foi possível abrir a base</h3><p>{error}</p><button className="button primary" onClick={() => setSettings(true)}>Importar base JSON</button></div>
              : !db ? <div className="empty-state"><LoaderCircle className="spin" /><p>Carregando cartas…</p></div>
              : cards.length === 0 ? <div className="empty-state"><Search size={34}/><h3>Nenhuma carta encontrada</h3><button className="button primary" onClick={clear}>Limpar busca e filtros</button></div>
              : moonGroups.length ? moonGroups.map(({name,items}) => <section className="catalog-moon-group" key={name} aria-label={name || 'Lua não identificada'}>
                <h2>{name && <TagGraphic tag={availableTags.find(tag => tag.kind === 'moon' && tag.name === name)!} />}{name || 'Lua não identificada'}<small>{items.length}</small></h2>
                <div className={'card-grid '+prefs.size}>{items.map(card => tile(card, items))}</div>
              </section>)
              : <div className={'card-grid '+prefs.size}>{cards.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE).map(card => tile(card))}</div>}
            {showPagination && <CatalogPagination {...pagination} position="bottom" />}
          </div>
        </>}
      </main>
    </div>
    {current && <CardDetail card={current} index={Math.max(index,0)} total={index < 0 ? 1 : detailCards.length} language={prefs.language}
      onLanguage={language => setPrefs(previous => ({ ...previous, language }))} onClose={() => setSelected(null)} onNavigate={navigate}
      tags={allTags.get(current.id) || []} availableTags={availableTags} onSaveTags={tags => saveTags(current, tags)} onFilterTag={tag => pickTag(tag, true)}
      childrenCards={relations.children.get(current.id) || []} parents={relations.parents.get(current.id) || []} onRelated={openRelated} unresolved={relations.unresolved.has(current.id)} />}
 {settings&&<Dialog title="Configurações e base de dados" onClose={()=>setSettings(false)}><div className="settings-content"><h2>Base de dados</h2><p className="muted">Dados da Wiki oficial e correções verificadas em capturas do jogo, armazenados localmente. Nenhuma conta necessária.</p>{db&&<><div className="coverage-grid"><Coverage label="Cartas importadas" value={db.cards.length}/><Coverage label="Traduções completas" value={db.cards.filter(c=>c.translationStatus==='translated').length}/><Coverage label="Pendentes de tradução" value={db.cards.filter(c=>c.translationStatus!=='translated').length}/><Coverage label="Imagens referenciadas" value={db.cards.filter(c=>c.image?.url).length}/></div><h3>Integridade e cobertura</h3><button className="button" onClick={()=>{setSettings(false);goPage(true)}}>Central de pendências</button><p>{db.discovery.coverageNote}</p><p>{db.discovery.cardPages} páginas de cartas descobertas · {db.cards.filter(c=>c.validation==='verified').length} cartas completamente validadas · {db.discovery.unresolved.length} referências não resolvidas.</p><p className="tiny">Lacunas e divergências são sinalizadas nas fichas. A raridade numérica não é convertida automaticamente em probabilidade.</p></>}<h3>Atualização da base</h3><p>{service?'Serviço local disponível. A atualização consulta a API oficial, valida a nova base e preserva backups.':'Modo estático. Importe um JSON no formato do aplicativo para atualizar a base neste navegador.'}</p><div className="settings-buttons"><button className="button primary" onClick={()=>fileInput.current?.click()}><Upload size={16}/>Importar JSON</button><button className="button" disabled={!db} onClick={()=>db&&downloadDatabase(db)}><Download size={16}/>Exportar base</button>{local&&<button className="button" onClick={async()=>{try{const original=await fetchDatabase();await clearLocalDatabase();setDb(original);setLocal(false);setNotice('Base distribuída restaurada.')}catch(e){setNotice(String(e))}}}>Restaurar base distribuída</button>}</div><input ref={fileInput} type="file" accept=".json,application/json" hidden aria-label="Arquivo de base JSON" onChange={e=>{const f=e.target.files?.[0];if(f)void importFile(f);e.target.value=''}}/><h3>Artes locais autorizadas</h3><p>Se você possui arquivos que pode armazenar, importe-os pelo nome original da imagem na Wiki. Eles ficam apenas neste navegador e funcionam offline. PNG, JPG, WebP ou GIF, até 20 MB por arquivo.</p><button className="button" disabled={!db} onClick={()=>artInput.current?.click()}><Upload size={16}/>Carregar artes autorizadas</button><input ref={artInput} type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" hidden aria-label="Arquivos de artes autorizadas" onChange={async e=>{const files=e.target.files;if(files&&db){try{const result=await importArt(files,db.cards);setNotice(`${result.imported} artes armazenadas; ${result.ignored} arquivos sem correspondência ou formato aceito.`)}catch(err){setNotice("Não foi possível armazenar as artes: "+String(err))}}e.target.value=""}}/><h3>Offline, fontes e direitos</h3><p>A interface, os textos, as 19 artes e os 12 ícones de War of the Seas ficam disponíveis offline após o primeiro acesso à versão de produção. Correções verificadas são preservadas nas atualizações e na importação de bases antigas. As imagens externas usam URLs da Wiki e exigem conexão. O CDN bloqueou o acesso no teste inicial (HTTP 403). Artes importadas por você ficam no navegador. Os arquivos da Wiki não foram copiados sem licença individual confirmada.</p><p>Texto da Wiki sob CC BY-SA, salvo indicação em contrário. Traduções são adaptações. Imagens pertencem aos respectivos titulares e podem ter licenças diferentes.</p><div className="settings-links"><a href="https://anime-card-clash-official.fandom.com/wiki/Card_Index" target="_blank" rel="noreferrer">Wiki e histórico de autores <ExternalLink size={14}/></a><a href="https://www.fandom.com/licensing" target="_blank" rel="noreferrer">Licenciamento do Fandom <ExternalLink size={14}/></a></div><button className="text-button" onClick={()=>{setPrefs(defaults);setNotice('Preferências redefinidas.')}}>Redefinir preferências do catálogo</button></div></Dialog>}
 {(notice||updating)&&<div className={`toast ${updating?'updating':''}`} role="status">{updating?<LoaderCircle size={18} className="spin"/>:<Info size={18}/>}<span>{updating?status:notice}</span>{!updating&&<button aria-label="Dispensar aviso" onClick={()=>setNotice('')}><X size={16}/></button>}</div>}
 </div>
}

function CatalogPagination({ page, pages, count, position, onPage }: {
  page: number; pages: number; count: number; position: 'top' | 'bottom'; onPage: (page: number) => void;
}) {
  return <nav className={`pagination pagination-${position}`} aria-label={position === 'top' ? 'Paginação superior' : 'Paginação inferior'}>
    <span>Exibindo {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, count)} de {count} cartas</span>
    <div>
      <button className="icon-button" aria-label="Página anterior" disabled={page === 1} onClick={() => onPage(page - 1)}><ChevronLeft size={18} /></button>
      <span>{page} <span className="muted">/ {pages}</span></span>
      <button className="icon-button" aria-label="Próxima página" disabled={page === pages} onClick={() => onPage(page + 1)}><ChevronRight size={18} /></button>
    </div>
  </nav>;
}

function Coverage({label,value}:{label:string;value:number}){return <div><strong>{value}</strong><span>{label}</span></div>}
function CardTile({card,typeTag,onClick,selected=false}:{card:Card;typeTag?:Tag;onClick:()=>void;selected?:boolean}){return <button className={`card-tile ${selected?'selected':''}`} aria-pressed={selected} onClick={onClick} aria-label={`Ver ${card.name}`}><div className="card-image-area"><CardArt card={card}/></div><div className="card-caption"><strong title={card.name}>{card.name}</strong><span>{typeTag&&<><i className={typeTag.name===typeTags[0].name?"type-dot attack":"type-dot support"}/>{typeTag.name===typeTags[0].name?"Ataque":"Suporte"}<span className="caption-separator">·</span></>}{card.rarity||'Raridade não informada'}</span></div></button>}
function SelectControl({label,value,onChange,options}:{label:string;value:string;onChange:(s:string)=>void;options:string[][]}){return <div className="select-control"><select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>{options.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select><ChevronDown size={14}/></div>}
