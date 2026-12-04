import { useMemo, useState } from 'react';
import { BookOpen, Boxes, CheckCheck, ChevronDown, Compass, Crown, Flame, Gem, Globe2, Layers, Moon, Package, ScrollText, Shield, Sparkles, Swords, Target, TowerControl, Trophy, WandSparkles, Waves, type LucideIcon } from 'lucide-react';
import type { Card, Database } from '../schema';
import type { Filters } from '../lib/catalog';
import { label } from '../labels';

const categoryStyle: Record<string, { icon: LucideIcon; tone: string; caption: string }> = {
  'Regular Cards': { icon: Swords, tone: 'sapphire', caption: 'O início de toda coleção' },
  'Regular Support Cards': { icon: Shield, tone: 'cyan', caption: 'A força por trás da equipe' },
  'Pack-Specific Cards': { icon: Package, tone: 'violet', caption: 'Exclusivas de cada pacote' },
  'Boss Cards': { icon: Crown, tone: 'amber', caption: 'Encontros do modo história' },
  'Raid Mode Boss Cards': { icon: Flame, tone: 'coral', caption: 'Conquistas em grandes desafios' },
  'Character Quests Cards': { icon: ScrollText, tone: 'mint', caption: 'Histórias que desbloqueiam cartas' },
  'Towers Craftable Cards': { icon: TowerControl, tone: 'indigo', caption: 'Uma conquista a cada andar' },
  'Dungeon Mode Craftable Cards': { icon: Gem, tone: 'rose', caption: 'Descobertas nas profundezas' },
  'Moon Cycle Cards': { icon: Moon, tone: 'lilac', caption: 'Sob a influência das luas' },
  'Battle Pass Exclusive Cards': { icon: Trophy, tone: 'gold', caption: 'Recompensas de cada temporada' },
  'World Boss Event Cards': { icon: Globe2, tone: 'aqua', caption: 'Desafios além dos limites' },
  'Lost Banner Cards': { icon: WandSparkles, tone: 'plum', caption: 'Cartas que reencontram seu caminho' },
};
const preferred = Object.keys(categoryStyle);

export function Explore({ db, onBrowse, onPending }: { db: Database; onBrowse: (filters: Filters) => void; onPending: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const categories = useMemo(() => {
    const all = [...new Set(db.cards.flatMap(c => c.categories))];
    return [...preferred.filter(c => all.includes(c)), ...all.filter(c => !preferred.includes(c)).sort()];
  }, [db]);
  const complete = db.cards.filter(c => c.translationStatus === 'translated').length;
  const percent = db.cards.length ? Math.round(complete / db.cards.length * 100) : 0;
  const packs = new Set(db.cards.flatMap(c => c.packs)).size;
  const events = new Set(db.cards.flatMap(c => c.events)).size;
  return <div className="explore-view view-enter">
    <div className="view-breadcrumb"><Compass size={14} /><span>Biblioteca</span><span>/</span><strong>Explorar</strong><span className="edition-label">ANIME CARD CLASH</span></div>
    <section className="explore-hero glass-panel">
      <div className="hero-copy"><p className="eyebrow"><Sparkles size={15} /> SEU PRÓXIMO UNIVERSO</p><h1>Cada carta.<br /><span>Uma nova descoberta.</span></h1><p className="hero-description">Personagens, habilidades e histórias.<br />Todo o seu universo de cartas, em um só lugar.</p><button className="button primary hero-action" onClick={() => onBrowse({})}><Layers size={18} />Explorar o álbum<span className="button-count">{db.cards.length}</span></button></div>
      <div className="crystal-scene" aria-hidden="true"><div className="crystal-orbit orbit-one" /><div className="crystal-orbit orbit-two" /><div className="crystal-plinth" /><div className="crystal-pane pane-back" /><div className="crystal-pane pane-mid" /><div className="crystal-pane pane-front"><span className="crystal-emblem"><Layers strokeWidth={1.1} /></span><span className="crystal-wordmark">ANIME CARD CLASH</span><span className="crystal-rule" /><span className="crystal-micro">CARD DATABASE</span></div><span className="scene-spark spark-one" /><span className="scene-spark spark-two" /></div>
      <div className="hero-metrics"><Metric icon={Layers} value={db.cards.length} title="Cartas no catálogo" /><Metric icon={Boxes} value={packs} title="Pacotes documentados" /><Metric icon={Sparkles} value={events} title="Eventos identificados" /></div>
    </section>
    <div className="section-heading"><div><p className="eyebrow">ENCONTRE SEU CAMINHO</p><h2>Explore por categoria</h2></div><span className="section-caption">{categories.length} categorias · possibilidades para explorar</span></div>
    <div className="category-grid">{(expanded ? categories : categories.slice(0, 12)).map(category => {
      const style = categoryStyle[category] || { icon: category.includes('Moon') ? Moon : category.includes('Event') ? Sparkles : category.includes('Summon') ? WandSparkles : Target, tone: 'violet', caption: 'Descubra as cartas documentadas' };
      const Icon = style.icon; const count = db.cards.filter(c => c.categories.includes(category)).length;
      return <button className={`category-tile tone-${style.tone}`} key={category} onClick={() => onBrowse({ categories: [category] })} aria-label={`Explorar ${label(category)}, ${count} cartas`}><span className="tile-top"><span className="category-icon"><Icon size={27} strokeWidth={1.5} /></span><span className="category-count">{count}<small>cartas</small></span></span><strong>{label(category)}</strong><span className="category-caption">{style.caption}</span><span className="tile-reflection" aria-hidden="true" /></button>;
    })}</div>
    <button className="expand-categories" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Mostrar categorias principais' : `Ver todas as ${categories.length} categorias`}<ChevronDown size={15} className={expanded ? 'rotated' : ''} /></button>
    <div className="explore-bottom"><section className="translation-insight glass-panel"><span className="insight-icon"><BookOpen size={23} /></span><div><p className="eyebrow">CADA DETALHE IMPORTA</p><h3>Seu catálogo, em português.</h3><p>{complete} cartas com tradução completa. Os rascunhos ficam identificados para revisão.</p><div className="translation-track" role="progressbar" aria-label="Cartas completamente traduzidas" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${percent}%` }} /></div><span className="progress-caption">{complete} de {db.cards.length} cartas <strong>{percent}%</strong></span></div><button className="button" onClick={onPending}>Ver pendências</button></section><section className="archive-insight glass-panel"><CheckCheck size={22} /><div><h3>Uma biblioteca que evolui.</h3><p>Dados da Wiki oficial, originais preservados e atualizações locais verificadas.</p><a href={db.source} target="_blank" rel="noreferrer">Conhecer a fonte</a></div><Waves className="insight-watermark" size={100} strokeWidth={.8} aria-hidden="true" /></section></div>
  </div>;
}
function Metric({ icon: Icon, value, title }: { icon: LucideIcon; value: number; title: string }) { return <div><Icon size={18} strokeWidth={1.5} /><strong>{value}</strong><span>{title}</span></div>; }
