import type { Translation } from '../schema';
export function numericTokens(text: string): string[] {
  return [...text.matchAll(/[+-]?(?:\d+(?:[.,]\d+)*|\.\d+)(?:\s*%|[KMBTQ](?=\b)|x(?=\b))?/gi)].map(match => {
    let token = match[0].replace(/\s/g, '').replace(/^\+/, '');
    const context = text.slice(0, match.index);
    // O hífen em um intervalo ou em “below-50%” não indica um valor negativo.
    if (token.startsWith('-') && /(?:\d$|\d%\s*$|\bbelow$)/i.test(context)) token = token.slice(1);
    // Decimais com uma ou duas casas são inequívocos. Preserve os números de versão e os separadores de milhar.
    token = token.replace(/^(-?\d+),(\d{1,2})([%KMBTQx]?)$/i, '$1.$2$3');
    return token.replace(/[kmbtq]$/i, s => s.toUpperCase()).replace(/x$/i, 'x');
  }).sort();
}
export function numbersPreserved(en:string,pt:string):boolean{return JSON.stringify(numericTokens(en))===JSON.stringify(numericTokens(pt))}
export function translatedText(value:Translation,language:'pt'|'en'):string|null{if(language==='en')return value.en;if(value.status==='review'&&value.pt?.trim()===value.en.trim())return null;return value.pt&&numbersPreserved(value.en,value.pt)?value.pt:null}
