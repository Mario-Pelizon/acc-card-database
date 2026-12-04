import {useEffect,useState,type ReactNode} from 'react';
import {ChevronDown,Layers,Moon,Package,Calendar,MapPin,Flame,TowerControl,Gem,Globe,Flag,Sparkles} from 'lucide-react';
import type {Card} from '../schema';
import type {Filters,Group} from '../lib/catalog';
import {albumGroups} from '../lib/hierarchy';
import {label} from '../labels';
import {moonIcon} from '../lib/moons';
const icons={moons:Moon,packs:Package,seasons:Calendar,collections:MapPin,raids:Flame,towers:TowerControl,dungeons:Gem,worldboss:Globe,banners:Flag,events:Sparkles};
export function AlbumGroups({cards,mode,filters,size,renderCard,onReset}:{cards:Card[];mode:Group;filters:Filters;size:string;renderCard:(c:Card)=>ReactNode;onReset:()=>void}){
 const groups=albumGroups(cards,mode);const[active,setActive]=useState<string|null>(null);const[closed,setClosed]=useState<Set<string>>(new Set());const[limits,setLimits]=useState<Record<string,number>>({});
 const scope=JSON.stringify([mode,filters]);useEffect(()=>{setActive(null);setClosed(new Set());setLimits({})},[scope]);
 const selected=groups.some(([name])=>name===active)?active:null;
 const Icon=icons[mode as keyof typeof icons]||Layers;
 const category=(filters.categories||[]).map(label).join(' · ')||'Conjuntos';
 return <div className="hierarchical-album"><nav className="set-breadcrumb" aria-label="Caminho dos conjuntos"><button onClick={onReset}>Álbum completo</button><span>/</span><button onClick={()=>setActive(null)}>{category}</button>{selected&&<><span>/</span><strong>{selected}</strong></>}</nav>
 <div className="set-controls"><span>{groups.length} conjuntos · {new Set(cards.map(c=>c.id)).size} cartas únicas</span><div><button className="text-button" onClick={()=>setClosed(new Set())}>Expandir todos</button><button className="text-button" onClick={()=>setClosed(new Set(groups.map(([n])=>n)))}>Recolher todos</button></div></div>
 {groups.length>1&&<nav className={`set-navigation ${mode==='moons'?'moon-navigation':''}`} aria-label="Navegar entre conjuntos"><button aria-pressed={!selected} onClick={()=>setActive(null)}>Todos os conjuntos</button>{groups.map(([name,items])=><button key={name} aria-pressed={selected===name} onClick={()=>setActive(name)}>{mode==='moons'&&moonIcon(name)&&<img className="moon-shortcut-icon" src={moonIcon(name)!} alt="" aria-hidden="true" title="Recorte da loja: preço exibido, não chance"/>}{name}<small>{items.length}</small></button>)}</nav>}
 {mode==='moons'&&<p className="tiny moon-price-note">A ordem das luas é documentada no manifesto. Imagens do jogo não são distribuídas neste pacote; associações e nomes são preservados.</p>}
 {groups.filter(([name])=>!selected||name===selected).map(([name,items])=><section className="album-set" key={name} aria-label={`Conjunto ${name}`}><h3><button className="set-heading" aria-expanded={!closed.has(name)} onClick={()=>setClosed(prev=>{const next=new Set(prev);if(next.has(name))next.delete(name);else next.add(name);return next})}>{mode==='moons'&&moonIcon(name)?<img className="moon-section-icon" src={moonIcon(name)!} alt="" aria-hidden="true"/>:<Icon size={19}/>}<span>{name}</span><small>{items.length} cartas</small><ChevronDown size={17}/></button></h3>{!closed.has(name)&&<><div className={`card-grid ${size}`}>{items.slice(0,limits[name]||24).map(renderCard)}</div>{items.length>(limits[name]||24)&&<button className="button set-more" onClick={()=>setLimits(p=>({...p,[name]:(p[name]||24)+24}))}>Mostrar mais cartas deste conjunto</button>}</>}</section>)}
 </div>
}
