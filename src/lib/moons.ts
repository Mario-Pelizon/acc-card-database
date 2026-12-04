import { bundledAsset } from './assets';
// Ordem observada na captura da loja 11.0.3. Luas antigas sem ícone são preservadas.
export const moonOrder=['Harvest Moon','Snow Moon','Blood Moon','Wolf Moon','Blue Moon','Eclipse Moon','Monarch Moon','Tsukuyomi Moon','Inferno Moon','Abyss Moon','Spirit Moon','Heavenly Moon'];
export function moonIcon(name:string):string|null{return moonOrder.includes(name)?bundledAsset(`/manual_assets/war_of_the_seas/moon_icons/${name.toLowerCase().replaceAll(' ','_')}.png`) || null:null}
