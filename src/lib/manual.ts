import overrides from '../../data/manual-overrides.json';
import type {Card,Database} from '../schema';
const corrections=overrides as unknown as Record<string,{name:string;fields:Partial<Card>}>;
/** Correções verificadas são independentes da origem (Wiki, JSON ou cache antigo). */
export function applyManualCard(card:Card):Card{
 const patch=corrections[card.id];
 if(!patch||patch.name!==card.name)return card;
 const corrected={...card,...structuredClone(patch.fields)};
 if(corrected.image?.local)corrected.issues=corrected.issues.filter(i=>i!=='Imagem não resolvida pela API.');
 const texts=[corrected.obtainment,corrected.notes,...corrected.abilities.flatMap(a=>[a.name,a.effect]),...(corrected.verification?.markers.map(m=>m.text)||[])];
 corrected.translationStatus=corrected.abilities.length&&texts.every(t=>!t.en||t.status==='translated')?'translated':texts.some(t=>t.status==='review')?'review':'pending';
 return corrected;
}
export function applyManualDatabase(db:Database):Database{return {...db,cards:db.cards.map(applyManualCard)}}
