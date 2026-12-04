# ACC Card Database

**Catálogo local de Anime Card Clash · React · TypeScript · Vite**

Uma interface para explorar **627 registros de cartas** a partir da Wiki, pesquisar nomes, combinar filtros e consultar efeitos e atributos. O projeto reúne importação de dados, validação com Zod, traduções incrementais e armazenamento local no navegador.

> Projeto independente. A base é um retrato da documentação consultada, não uma garantia de cobertura completa ou atualização em tempo real. As imagens do jogo não são redistribuídas nesta versão.

## O que é possível explorar

- Explorar o álbum, filtros por tags e central de pendências, com pesquisa, paginação e conjuntos lunares.
- Consultar bordas Basic, Gold, Rainbow e Secret sem contá-las como quatro cartas diferentes; formas e invocações com fichas próprias continuam separadas.
- Alternar textos EN/PT-BR, mantendo visíveis os estados de tradução e revisão.
- Importar/exportar JSON validado e guardar preferências e artes autorizadas em IndexedDB.
- Atualizar a base pela API MediaWiki, com cache, checkpoint, validação e backup locais.
- Usar a interface e textos offline após a primeira carga da versão de produção.

## Executar localmente

Requisito: Node.js 22.12+.

```sh
npm ci
npm run data:validate
npm run build
npm start
```

Abra **http://127.0.0.1:4173**. Para desenvolvimento: npm run dev. No Windows, INICIAR.bat oferece o mesmo fluxo; após alterações, refaça o build. ACC_PORT permite escolher outra porta. O servidor escuta apenas no computador local.

## Verificar qualidade

```sh
npm test
npx playwright install chromium
ACC_NO_IMPORT=1 npm run test:e2e
npm run build
npm audit
```

Os testes cobrem catálogo, filtros, relações, importação, traduções e navegação. ACC_NO_IMPORT=1 deixa de executar apenas o teste de atualização real da Wiki, que altera dados e depende da rede. No PowerShell, defina $env:ACC_NO_IMPORT="1" antes de npm run test:e2e. Os relatórios são gerados em reports/ e não são versionados. Os testes do pacote público verificam a ausência intencional de imagens sem licença; não declaram que essas imagens foram fornecidas.

## Fonte, traduções e limitações

Fonte: [Anime Card Clash official Wiki](https://anime-card-clash-official.fandom.com/wiki/Card_Index), via API MediaWiki. Cada carta conserva página e revisão de origem. Os **627 registros** são a quantidade deste snapshot, incluindo registros com lacunas sinalizadas.

- PT-BR é **parcial**: translated indica texto aprovado; review e pending exigem conferência no original. Números são validados, mas isso não garante qualidade semântica.
- Raridade, chance e borda são campos distintos. Valores desconhecidos não são calculados nem inventados.
- Franquias só entram nos filtros quando há associação confirmada. A base não promete completude de efeitos, imagens ou métodos de obtenção.
- O CDN/HTML da Wiki apresentou 403 no ambiente original. URLs de arte não garantem carregamento; o aplicativo oferece o estado “Imagem indisponível”. Nenhum bloqueio foi contornado.
- Artes locais, recortes e ícones do jogo foram omitidos por falta de autorização confirmada de redistribuição. Os arquivos originais foram preservados fora desta cópia. Consulte [recursos visuais](public/manual_assets/README.md).
- O service worker usa caminhos a partir da raiz. A hospedagem em subpastas, como GitHub Pages por projeto, exige adaptação; este repositório documenta execução local.

## Atualização dos dados

```sh
npm run data:update
npm run data:validate
npm run data:report
```

A atualização consulta a rede e pode alterar a base local; revise o resultado antes de versioná-lo. Cartas ausentes não são excluídas automaticamente. Cache, modelos neurais opcionais, backups e snapshots de API não são publicados. Traduções e procedimentos avançados estão no [manual original](docs/README-original.md), preservado como registro da versão local; as referências a imagens e relatórios nesse manual descrevem o pacote original.

## Estrutura

| Caminho | Responsabilidade |
| --- | --- |
| src/components/ | Interface, filtros, fichas e diálogos |
| src/lib/ e src/services/ | Catálogo, relações, traduções e persistência |
| src/schema.ts | Validação Zod |
| public/data/ | Snapshot distribuído |
| data/ | Memória de tradução e sobreposições revisáveis |
| scripts/ | Importador, servidor e relatórios |
| tests/ | Testes unitários, navegador e fixture histórica |

## Créditos e licença

Textos da Wiki e adaptações: CC BY-SA 3.0, salvo exceções na fonte. Código autoral: licença explícita ainda não definida. Dependências: licenças próprias. Imagens e marcas: direitos individuais. Veja [LICENSE.md](LICENSE.md) e [ATTRIBUTION.md](ATTRIBUTION.md).
