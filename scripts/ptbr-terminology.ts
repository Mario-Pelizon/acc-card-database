const preserveCase = (match: string, value: string) =>
  /^\p{Lu}/u.test(match) ? value[0].toUpperCase() + value.slice(1) : value;

/** Padroniza termos com equivalências verificadas. A conferência das mecânicas do rascunho é feita à parte. */
export function localizeCombatTerms(en: string, pt: string): string {
  let result = pt.trim();
  if (/\bturns?\b/i.test(en)) {
    result = result
      .replace(/\b(?:a |em )?cada outra (?:volta|curva|rotação)\b|\b(?:em )?(?:todas )?as outras (?:voltas|curvas|rotações)\b|\bem qualquer outra (?:volta|curva|rotação)\b/gi,
        match => preserveCase(match, 'a cada dois turnos'))
      .replace(/\b(?:a |em )?cada volta\b/gi, match => preserveCase(match, 'a cada turno'))
      .replace(/\b(?:da|na|à|a) (primeira|segunda|terceira|última|próxima|mesma) volta\b/gi,
        (match, ordinal: string) => {
          const article = { da: 'do', na: 'no', 'à': 'ao', a: 'o' }[match.split(' ')[0].toLowerCase()];
          return preserveCase(match, `${article} ${ordinal.toLowerCase().slice(0, -1)}o turno`);
        })
      .replace(/\b(as|das|nas) (próximas|últimas|primeiras) (\d+ )?voltas\b/gi,
        (match, article: string, ordinal: string, count = '') => preserveCase(match,
          `${{ as: 'os', das: 'dos', nas: 'nos' }[article.toLowerCase()]} ${ordinal.toLowerCase().slice(0, -2)}os ${count}turnos`))
      .replace(/\b(?:essa|esta|nessa|nesta) volta\b/gi, match => preserveCase(match, match.toLowerCase().replace('a volta', 'e turno')))
      .replace(/\b(?:na|da|à) volta (par|ímpar|seguinte|anterior)\b/gi, (match, modifier: string) =>
        preserveCase(match, `${{ na: 'no', da: 'do', 'à': 'ao' }[match.split(' ')[0].toLowerCase()]} turno ${modifier}`))
      .replace(/\buma volta\b/gi, match => preserveCase(match, 'um turno'))
      .replace(/\bpor volta\b(?!\s+de\b)/gi, match => preserveCase(match, 'por turno'))
      .replace(/\b(\d+(?:ª|a|º)?\s+)(?:voltas?|curvas?|rotaç(?:ão|ões))\b/gi,
        (_, duration: string, offset: number, text: string) => duration.replace(/([\da])(?:ª|a)\s$/, '$1º ') +
          (/^1\s$/.test(duration) && !/\d+\s+a\s+$/i.test(text.slice(0, offset)) ? 'turno' :
            /[ªaº]\s$/.test(duration) ? 'turno' : 'turnos'))
      .replace(/\bpara (\d+ (?:a \d+ )?turnos?)\b/gi, (match, duration: string) => preserveCase(match, `por ${duration}`))
      .replace(/(^|[.!?]\s+|\n+)(por \d+ (?:a \d+ )?turnos?)\b/g, (_, start: string, phrase: string) => `${start}P${phrase.slice(1)}`);
    if (/\bevery other turn\b/i.test(en)) {
      result = result.replace(/\bem outras curvas\b/gi, match => preserveCase(match, 'a cada dois turnos'));
    }
    if (/\bodd turns?\b/i.test(en)) result = result.replace(/\bem curvas estranhas\b/gi, 'nos turnos ímpares');
    if (/\b(?:odd|even) turns?\b/i.test(en)) result = result.replace(/\bem viragens (pares|ímpares)\b/gi, 'nos turnos $1');
    if (!/\brounds?\b/i.test(en)) {
      result = result.replace(/\b(a |em )?cada rodada\b/gi, match => preserveCase(match, 'a cada turno'))
        .replace(/\bpor rodada\b/gi, match => preserveCase(match, 'por turno'));
    }
  }

  if (/\bcards?\b/i.test(en)) {
    result = result
      .replace(/\b(este|esse|neste|nesse|deste|desse|pelo|ao|do|no|o|um) cartão\b/gi, (match, article: string) => {
        const feminine: Record<string, string> = { este: 'esta', esse: 'essa', neste: 'nesta', nesse: 'nessa',
          deste: 'desta', desse: 'dessa', pelo: 'pela', ao: 'à', do: 'da', no: 'na', o: 'a', um: 'uma' };
        return preserveCase(match, `${feminine[article.toLowerCase()]} carta`);
      })
      .replace(/\b(os|dos|nos|aos|estes|esses) cartões\b/gi, (match, article: string) => preserveCase(match,
        `${{ os: 'as', dos: 'das', nos: 'nas', aos: 'às', estes: 'estas', esses: 'essas' }[article.toLowerCase()]} cartas`))
      .replace(/\bcartão\b/gi, match => preserveCase(match, 'carta'))
      .replace(/\bcartões\b/gi, match => preserveCase(match, 'cartas'))
      .replace(/\b(esta|essa|a) placa\b/gi, (match, article: string) => preserveCase(match, `${article} carta`));
  }
  if (/\bstats\b/i.test(en)) {
    result = result
      .replace(/\b(as|das|nas|suas|nossas|estas|essas) estatísticas\b/gi, (match, article: string) => preserveCase(match,
        `${{ as: 'os', das: 'dos', nas: 'nos', suas: 'seus', nossas: 'nossos', estas: 'estes', essas: 'esses' }[article.toLowerCase()]} atributos`))
      .replace(/\bestatísticas (?:de base|básicas)\b/gi, match => preserveCase(match, 'atributos base'))
      .replace(/\bestatísticas\b/gi, match => preserveCase(match, 'atributos'));
  }
  if (/\b(?:cooldown|cool-down|recharge)\b/i.test(en)) {
    result = result
      .replace(/\btempo de arrefecimento\b/gi, match => preserveCase(match, 'tempo de recarga'))
      .replace(/\b(?:vai|entra) (?:no|em) arrefecimento\b/gi, match => preserveCase(match, 'entra em recarga'))
      .replace(/\b(?:a arrefecimento|o arrefecimento)\b/gi, match => preserveCase(match, 'o tempo de recarga'))
      .replace(/\barrefecimento\b/gi, match => preserveCase(match, 'tempo de recarga'));
  }
  if (/\bstun\w*\b/i.test(en)) {
    result = result.replace(/\baturdir\b/gi, match => preserveCase(match, 'atordoar'))
      .replace(/\baturd([ioa]d[oa]s?)\b/gi, (_, ending: string) => `atordo${ending.replace(/^i/, 'a')}`);
  }
  if (/\b(?:dodg\w*|evad\w*|evasi\w*)\b/i.test(en)) {
    result = result.replace(/\bchance de dodges?\b/gi, match => preserveCase(match, 'chance de esquiva'));
  }
  if (/\b(?:on|upon) entry\b/i.test(en)) {
    result = result.replace(/(^|[.!?]\s+|\n+)(?:No momento da entrada|No envio|No momento do envio)(?=[,.:\s])/gi,
      '$1Ao entrar em campo');
  }
  if (/\benemies\b/i.test(en)) result = result.replace(/\b(?:enemies|enemias)\b/gi, match => preserveCase(match, 'inimigos'));
  if (/\b(?:DMG|damage)\b/i.test(en)) {
    result = result.replace(/(\d+(?:[.,]\d+)?%)\s+DMG\b/g, '$1 de dano')
      .replace(/\bDMG\b/g, 'dano');
  }
  return result
    .replace(/\bcontra-\s+ataqu/gi, match => preserveCase(match, 'contra-ataqu'))
    .replace(/\bcontraatac/gi, match => preserveCase(match, 'contra-atac'))
    .replace(/([\p{L}]+)-[ \t]+(se|l[oa]s?|lhes?|[oa]s?|me)(?=[\s,.!?;:]|$)/giu, '$1-$2')
    .replace(/[ \t]+([,.;!?])/g, '$1');
}
