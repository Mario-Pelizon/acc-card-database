# Anime Card Clash · Card Database

Enciclopédia local em React, TypeScript strict e Vite. Pesquisa, filtros combinados, agrupamento, paginação, fichas em PT-BR/EN e atualização pela API oficial MediaWiki. Nenhuma conta ou serviço pago.

## Iniciar no Windows 10/11

1. Tenha Node.js 22.12+ ou uma versão LTS mais recente instalada.
2. Abra **INICIAR.bat** com duplo clique.
3. O álbum abre em **http://127.0.0.1:4173**. Mantenha a janela aberta; Ctrl+C encerra o serviço.

Dependências são instaladas apenas se estiverem ausentes. A versão de produção só é compilada se `dist/index.html` ainda não existir. Após editar o código, execute `npm run build`. Atualizações de dados não exigem recompilar.

Pelo terminal:

```text
npm ci
npm run build
npm start
```

Para desenvolvimento: `npm run dev`. A variável `ACC_PORT` permite escolher outra porta. O servidor se vincula exclusivamente a `127.0.0.1`.

## Utilização

- Pesquise pelo nome original, tradução disponível ou alias. A busca ignora acentos e aceita pequenos erros. `/` leva à pesquisa.
- Opções do mesmo filtro se combinam com OR; dimensões diferentes se combinam com AND. A pesquisa continua ativa nos filtros.
- Ajuste o tamanho das cartas, a ordem e o agrupamento. As preferências ficam no navegador.
- Abra uma ficha para consultar efeitos, atributos e fonte. PT-BR/EN alterna os textos; ←/→ navega; Esc fecha.
- Raridades numéricas são preservadas como texto. Basic, Gold, Rainbow e Secret são **bordas**, com os atributos individuais documentados, e não quatro cartas diferentes.
- Formas e invocações com fichas próprias permanecem registros próprios. Skins são associações da carta. Uma duplicação textual documentada foi reconciliada em `data/identity-overrides.json`.

## Dados reais e limites conhecidos

A fonte é a [Wiki oficial](https://anime-card-clash-official.fandom.com/wiki/Card_Index), consultada pela [API MediaWiki](https://anime-card-clash-official.fandom.com/api.php). A importação percorre todas as páginas públicas do namespace principal, categorias, índice e metadados de arquivos. O índice usa seções e tabelas; as categorias MediaWiki são principalmente de manutenção. Os templates de ficha são interpretados preservando links e marcação aninhada. As revisões originais ficam em `data/source/`.

Consulte **reports/RELATORIO_FINAL.html** e **reports/validation.json** para os números atuais, categorias, lacunas e resultados dos testes.

- As páginas HTML e o CDN de imagens responderam HTTP 403 no ambiente de desenvolvimento. A API de texto e metadados funcionou normalmente. Nenhum bloqueio foi contornado.
- Uma URL de imagem documentada não comprova que o navegador conseguirá carregá-la. Artes bloqueadas exibem “Imagem indisponível”. Não existem artes geradas ou substituídas por imagens de outras cartas.
- As fichas não informam explicitamente as franquias de anime de modo consistente. Não inferimos anime pela aparência ou pelo nome. `data/franchise-associations.json` aceita associações com `franchise`, `status` e `source`; apenas `status: "confirmed"` entra nos filtros.
- Campos desconhecidos são nulos/listas vazias. A interface mostra “Não informado”. A disponibilidade é a da documentação, podendo depender de desbloqueios anteriores.
- Raridade, chance e borda são campos separados. O número de raridade não foi convertido em chance matemática sem declaração da fonte.
- A cobertura do jogo não é afirmada como 100%. Existe carta documentada no índice sem página individual; há valores divergentes entre fichas e tabelas. Tudo está sinalizado no relatório.

## Atualização

Use **Atualizar base** no álbum ou **ATUALIZAR_BASE.bat**. Comandos disponíveis:

```text
npm run data:import
npm run data:update
npm run data:validate
npm run data:report
```

O importador faz requisições sequenciais com pelo menos 850 ms entre chamadas. Respeita 403/401 sem repetir, tenta até três vezes em falhas temporárias, respeita Retry-After e interrompe para esperas maiores que 60 segundos. Há cache de respostas, checkpoint e exclusão mútua. Após interrupção, o PID é verificado e um lock órfão é recuperado; o cache da execução incompleta é reutilizado.

A nova base inteira passa pelo Zod antes de substituir `public/data/cards.json`. A troca usa arquivo temporário e rename, com backup em `data/backups/`. Cartas ausentes não são apagadas automaticamente. Falhas ficam em `reports/last-import-error.json`; dados anteriores permanecem disponíveis. `reports/changes.json` registra alterações por campo e referências antigas/novas.

Se uma execução antiga ainda estiver realmente em andamento, aguarde. Não remova o lock de um processo ativo. Backups e arquivos temporários não são distribuídos na compilação.

O serviço oferece somente rotas fixas de status e atualização, rejeita origem/Host externos e não aceita comandos arbitrários.

## Importação manual e versão estática

Sirva a pasta `dist/` em um servidor HTTP, como `npx vite preview --host 127.0.0.1`. Sem o serviço Node, **Atualizar base** abre a importação manual. Em **Configurações → Exportar base**, obtenha um exemplo real completo. Importe esse formato por **Importar JSON**.

O arquivo precisa conter `schemaVersion: 1`, metadados de origem, descoberta, histórico e uma lista de cartas compatível com `src/schema.ts`. IDs duplicados, estrutura inválida ou traduções publicadas com números divergentes são rejeitados. Limite: 20 MB. A base importada é validada antes de substituir a anterior e fica em IndexedDB somente nesse navegador. **Restaurar base distribuída** remove a sobreposição local. Não abra `index.html` diretamente com `file://`.

## Tradução incremental

O glossário fica em `data/glossary.json`. Original e PT-BR ficam separados. A memória `data/translations.json` usa SHA-256 do texto original; textos novos/alterados não herdam automaticamente traduções antigas. `data/reviewed-cards*.json` contém traduções revisadas vinculadas ao hash do efeito. Frases completas de obtenção com estrutura conhecida são traduzidas por padrões de sentença, preservando nomes próprios. Não é feita substituição de palavras para traduzir efeitos inteiros.

```text
npm run data:translate:prepare
npm run data:translate
```

O segundo comando incorpora a memória, atualiza os estados e gera `data/translation-queue.json`. `translated` significa texto revisado e com validação numérica aprovada; `review` é um rascunho pendente de revisão; `pending` não tem tradução aprovada. Uma carta só é contada como completamente traduzida se todos os seus campos textuais relevantes estiverem concluídos.

Há preparação opcional de **rascunhos neurais locais**, sem API paga:

```text
npm run data:translate:drafts
npm run data:translate
```

O modelo OPUS-MT é baixado uma vez em `data/models/` e executado em CPU pelo Node. A primeira preparação pode demorar. Nunca é carregado pelo aplicativo no navegador. Rascunhos ficam separados em `data/translation-drafts.json`, não se tornam revisados automaticamente e podem conter erros semânticos. A interface os identifica; rascunhos com divergências numéricas não são exibidos em PT-BR. Confira o original em EN antes de confiar em um texto ainda em revisão. Para aprovar, revise o par completo na memória, marque `reviewed: true` e rode `data:translate`.

## Offline e imagens

Depois do primeiro acesso à produção, o service worker mantém a interface e os textos locais offline. Pesquisas, filtros e fichas não fazem consultas externas. A versão de desenvolvimento não instala o service worker.

Imagens da Wiki são referências externas e podem exigir conexão ou estar bloqueadas. Não foram copiadas sem licença individual confirmada. Em **Configurações → Carregar artes autorizadas**, você pode selecionar arquivos que tem autorização para armazenar. Os nomes devem corresponder ao campo `image.file` da base (espaços e underscores são equivalentes). PNG, JPG, WebP e GIF de até 20 MB são aceitos. As artes ficam em IndexedDB no navegador, preservam suas proporções e funcionam offline. Arquivos sem correspondência não são usados. Exportar JSON não exporta blobs das artes.

## Validação

```text
npm test
npm run test:e2e
npm run build
```

Os testes de interface usam Chromium real via Playwright. Se ainda não estiver instalado: `npx playwright install chromium`. Execute os testes de interface com a versão de produção. O relatório interativo fica em `playwright-report/index.html`; resultados estruturados e capturas ficam em `reports/`.

## Estrutura

```text
src/components/     álbum, filtros, arte, diálogos e ficha
src/lib/            pesquisa, ordenação, agrupamento, tradução e preferências
src/services/       base, importação/exportação e IndexedDB
src/schema.ts       validação de todos os dados com Zod
public/data/        banco JSON principal distribuído
data/source/        revisões oficiais preservadas
data/cache/         respostas da API e retomada de importação
data/               glossário, traduções e associações revisáveis
scripts/            importação, atualização, relatórios e serviço local
tests/              testes unitários e testes de navegador
reports/            resultados, inconsistências e capturas reais
```

## Créditos e direitos

Dados e textos: colaboradores da [Anime Card Clash official Wiki](https://anime-card-clash-official.fandom.com/wiki/Anime_Card_Clash_official_Wiki). Cada carta mantém o link da página e a revisão de origem, cujo histórico identifica os autores. Conteúdo textual comunitário está sob CC BY-SA, salvo indicação em contrário; as traduções são adaptações. Consulte o [licenciamento do Fandom](https://www.fandom.com/licensing).

**Imagens têm direitos individuais.** A licença geral do texto não é atribuída automaticamente às artes. URLs da página de arquivo, licença e autor são preservados quando a API os informa. Este projeto não é afiliado à Roblox, ao desenvolvedor do jogo ou aos titulares das franquias. O código autoral e as dependências têm licenças próprias.

## Interface Premium UHD Glassmorphism

A página inicial agora é **Explorar**, com tiles de categorias e contagens reais. A navegação lateral (ou o dock no celular) permite alternar entre **Explorar**, **Álbum** e **Pendências**. As rotas locais são `#explore`, `#album` e `#pending`.

A Central de Pendências consulta os estados existentes da base: traduções, alertas da fonte e registros sem página individual. As fichas podem ser abertas diretamente dessa central, com navegação por teclado dentro da seleção. Na ficha, **Comparar bordas** apresenta os atributos documentados de Basic, Gold, Rainbow e Secret.

Os parâmetros visuais estão em `src/glass.css`: `--glass-*-opacity`, `--glass-blur`, `--glass-blur-modal`, `--glass-saturation`, `--reflection`, `--ambient-*` e `--rarity-*`. O blur é aplicado aos painéis principais; as miniaturas não recebem blur individual e as artes mantêm proporção e nitidez. Existem alternativas para ausência de backdrop-filter, transparência reduzida e movimento reduzido.

A validação visual desta etapa, com capturas em 1920×1080, 2560×1440, 3840×2160 e 390×844, está em **reports/glass/RELATORIO_VISUAL.html**. A base JSON foi preservada byte a byte. Nenhuma dependência gráfica foi adicionada.

## V0.3 — Conjuntos do álbum

A entrada por categoria ou filtros de contexto ativa **Agrupamento automático**. O usuário pode escolher Sem agrupamento ou um campo manual. As relações são lidas dos campos existentes e de padrões explícitos do método de obtenção original, sem modificar o JSON de cartas: luas, torres e raids só recebem nomes quando estes aparecem na documentação armazenada. Campos genéricos não são usados para inventar subdivisões.

Cada conjunto tem contador, ícone, expansão individual, expansão/recolhimento global e navegação compacta para exibir um conjunto. A pesquisa remove grupos vazios; a ordenação permanece dentro de cada grupo. Temporadas usam comparação numérica; não foi criada uma sequência de capítulos que a base não documenta. Conjuntos maiores carregam inicialmente 24 cartas e permitem mostrar mais. A contagem global continua única mesmo quando uma carta pertence a vários conjuntos.

Relações ausentes aparecem em **Não classificado** e na nova opção **Pendências → Não classificados**. Os estilos UHD Glassmorphism e o armazenamento das artes manuais são mantidos. Capturas desta etapa: `reports/v03/`.

## War of the Seas — capturas verificadas 11.0.3

Foram integradas 19 artes locais, 19 habilidades com tradução PT-BR revisada e marcadores próprios (não são traits), além de 12 recortes da loja lunar na ordem do jogo. As cartas já existiam: não foram criadas duplicatas. Full Moon foi preservada após as 12 luas fornecidas.

Recursos e proveniência: `public/manual_assets/war_of_the_seas/manifest.json`. O manifesto foi criado durante a integração, pois os ZIPs recebidos não incluíam esse arquivo nem ícones individuais. `acc_cartas_2 (1).zip` é idêntico a `acc_cartas_2.zip` e foi considerado uma vez.

As correções em `data/manual-overrides.json` são aplicadas pelo esquema no carregamento de JSON/cache e pelo atualizador ao mesclar a Wiki. Os valores anteriores estão em `verification.previous`; o backup integral e o relatório ficam em `reports/war-of-the-seas`. Para revisar uma correção futura, altere a sobreposição verificada com nova proveniência, sem substituir a captura original. Não rode `integrate-war.mjs` sobre outro backup: ele reproduz especificamente esta integração.

Os atributos Basic continuam como textos abreviados do jogo. Gold, Rainbow e Secret foram mantidos como documentados, sem calcular valores. Suportes sem HP/DMG mostram “Não se aplica”. Isso não declara as fichas completas: lacunas não verificadas permanecem. O cache de produção inclui cartas, efeitos, ícones e fontes locais; as demais imagens externas ainda dependem da rede ou de importação autorizada no navegador.
