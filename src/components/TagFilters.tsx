import { ChevronDown, Heart, Swords, Tags } from 'lucide-react';
import { categoryTags, childKinds, kindLabels, tagKey, typeTags, type Tag } from '../lib/card-tags';
import { moonOrder } from '../lib/moons';

export function TagGraphic({ tag }: { tag: Tag }) {
  return tag.icon ? <img src={tag.icon} alt="" width="36" height="30" /> : null;
}

type Props = {
  tags: Tag[];
  selected: string[];
  counts: Map<string, number>;
  onPick: (tag: Tag) => void;
  onClearType: () => void;
};

export function TagFilters({ tags, selected, counts, onPick, onClearType }: Props) {
  const activeCategory = categoryTags.find(tag => selected.includes(tagKey(tag)));
  const childKind = activeCategory && childKinds[activeCategory.name];
  const visible = (tag: Tag) => counts.has(tagKey(tag)) || selected.includes(tagKey(tag));
  const children = tags.filter(tag => tag.kind === childKind && visible(tag)).sort((a, b) => {
    if (childKind !== 'moon') return a.name.localeCompare(b.name, 'pt-BR', { numeric: true });
    const position = (name: string) => moonOrder.includes(name) ? moonOrder.indexOf(name) : moonOrder.length;
    return position(a.name) - position(b.name) || a.name.localeCompare(b.name);
  });
  const extraKinds = (['name', 'anime', 'extra', 'custom'] as const).filter(kind =>
    tags.some(tag => tag.kind === kind && visible(tag)));
  return <div className="tag-filters">
    <nav className="type-filters" aria-label="Tipo de carta">
      <button type="button" aria-pressed={!selected.some(key => key.startsWith('type:'))} onClick={onClearType}>Todas</button>
      {typeTags.map((tag, i) => {
        const Icon = i === 0 ? Swords : Heart;
        return <button key={tagKey(tag)} type="button" aria-pressed={selected.includes(tagKey(tag))} onClick={() => onPick(tag)}><Icon size={17} />{tag.name}</button>;
      })}
    </nav>
    <nav className="category-filters" aria-label="Categoria de carta">
      {categoryTags.map(tag => <button key={tagKey(tag)} type="button" aria-pressed={selected.includes(tagKey(tag))} onClick={() => onPick(tag)}>
        <TagGraphic tag={tag} /><span>{tag.name}</span><small>{counts.get(tagKey(tag)) || 0}</small>
      </button>)}
    </nav>
    {children.length > 0 && <nav className="specific-filters" aria-label={childKind === 'moon' ? 'Luas específicas' : kindLabels[childKind!]}>
      {children.map(tag => <button type="button" key={tagKey(tag)} onClick={() => onPick(tag)} aria-pressed={selected.includes(tagKey(tag))}>
        <TagGraphic tag={tag} />{tag.name}<small>{counts.get(tagKey(tag)) || 0}</small>
      </button>)}
    </nav>}
    {extraKinds.length > 0 && <details className="extra-tag-filters">
      <summary><Tags size={16} />Mais filtros<ChevronDown size={15} /></summary>
      <div className="extra-tag-options">
        {extraKinds.map(kind => <label key={kind}>{kindLabels[kind]}
          <select aria-label={kindLabels[kind]} value={selected.find(key => key.startsWith(kind + ':')) || ''} onChange={event => {
            const key = event.currentTarget.value || selected.find(key => key.startsWith(kind + ':'));
            const tag = tags.find(item => tagKey(item) === key);
            if (tag) onPick(tag);
          }}>
            <option value="">Todas</option>
            {tags.filter(tag => tag.kind === kind && visible(tag)).map(tag => <option key={tagKey(tag)} value={tagKey(tag)}>{tag.name}</option>)}
          </select>
        </label>)}
      </div>
    </details>}
  </div>;
}
