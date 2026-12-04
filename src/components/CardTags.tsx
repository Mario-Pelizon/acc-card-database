import { useState } from 'react';
import { Plus, Tags, X } from 'lucide-react';
import { categoryTags, childKinds, kindLabels, tagKey, uniqueTags, type Tag, type TagKind } from '../lib/card-tags';
import { TagGraphic } from './TagFilters';

type Props = {
  tags: Tag[];
  available: Tag[];
  onSave: (tags: Tag[]) => boolean;
  onFilter: (tag: Tag) => void;
};

export function CardTags({ tags, available, onSave, onFilter }: Props) {
  const [draft, setDraft] = useState<Tag[] | null>(null);
  const [choice, setChoice] = useState('');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<TagKind>('custom');
  const [message, setMessage] = useState('');
  const add = (tag: Tag) => {
    if (!draft) return;
    const parent = categoryTags.find(category => childKinds[category.name] === tag.kind);
    const existing = tag.kind === 'type' ? draft.filter(item => item.kind !== 'type') : draft;
    setDraft(uniqueTags([...existing, ...(parent ? [parent] : []), tag]));
    setMessage('');
  };

  return <section className="detail-section card-tags-section">
    <div className="card-tags-heading"><h3><Tags size={17} />Tags</h3>
      {draft === null && <button className="button" onClick={() => { setDraft(tags); setMessage(''); }}>Editar tags</button>}
    </div>
    {draft === null ? <div className="detail-tags">
      {tags.map(tag => <button key={tagKey(tag)} className="tag tag-filter-link" onClick={() => onFilter(tag)} aria-label={`Filtrar por ${tag.kind === 'anime' ? 'anime ' : ''}${tag.name}`}><TagGraphic tag={tag} />{tag.kind === 'anime' && <small>Anime</small>}{tag.name}</button>)}
      {tags.length === 0 && <span className="muted">Sem tags</span>}
    </div> : <>
      <div className="detail-tags">
        {draft.map(tag => <button key={tagKey(tag)} className="tag" aria-label={`Remover tag ${tag.name}`} onClick={() => {
          const childKind = tag.kind === 'category' ? childKinds[tag.name] : undefined;
          setDraft(draft.filter(item => tagKey(item) !== tagKey(tag) && childKind !== item.kind));
          setMessage('');
        }}>{tag.name}<X size={14} /></button>)}
      </div>
      <div className="tag-editor-row">
        <label>Tag existente<select value={choice} onChange={event => setChoice(event.target.value)}>
          <option value="">Escolher tag</option>
          {available.filter(tag => !draft.some(item => tagKey(item) === tagKey(tag))).map(tag =>
            <option key={tagKey(tag)} value={tagKey(tag)}>{tag.name} · {kindLabels[tag.kind]}</option>)}
        </select></label>
        <button className="button" disabled={!choice} onClick={() => {
          const tag = available.find(item => tagKey(item) === choice);
          if (tag) add(tag);
          setChoice('');
        }}>Vincular</button>
      </div>
      <form className="tag-editor-row" onSubmit={event => {
        event.preventDefault();
        if (!name.trim()) return;
        const tag = { kind, name: name.trim() };
        if (!tagKey(tag).split(':')[1]) { setMessage('Use um nome com letras ou números.'); return; }
        add(available.find(item => tagKey(item) === tagKey(tag)) || tag);
        setName('');
      }}>
        <label>Nome da tag<input value={name} maxLength={70} onChange={event => setName(event.target.value)} /></label>
        <label>Grupo da tag<select value={kind} onChange={event => setKind(event.target.value as TagKind)}>
          {(['custom', 'name', 'anime', 'moon', 'event', 'pack', 'phase', 'extra'] as const).map(value => <option key={value} value={value}>{kindLabels[value]}</option>)}
        </select></label>
        <button className="button" type="submit" disabled={!name.trim()}><Plus size={16} />Criar tag</button>
      </form>
      <div className="tag-editor-actions">
        <button className="button primary" onClick={() => {
          if (onSave(draft)) setDraft(null);
          else setMessage('Não foi possível salvar as tags neste navegador.');
        }}>Salvar tags</button>
        <button className="text-button" onClick={() => { setDraft(null); setChoice(''); setName(''); }}>Cancelar</button>
        {message && <span role="status">{message}</span>}
      </div>
    </>}
  </section>;
}
