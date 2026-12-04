# Listagens em escala — design (abordagem A aprovada; passo 1 — produtos — implementado)

> Status: `GET /products/page` e a `DataTable` em modo `server` estão no ar para produtos (admin e revendedora). Pendente: KPIs de produtos por agregação (ainda baixam a lista completa), coluna "com quem está" só de exibição (sem filtro/ordem no servidor), vendas e demais listas, galeria com "carregar mais", exportação no servidor.

## Problema
Hoje cada tela de listagem (produtos, vendas, devoluções, transferências, romaneios, clientes, fornecedores, usuários, modelos) baixa **todos os registros** de uma vez (`GET /products`, `GET /sales`…) e a tabela filtra, ordena e pagina no navegador. Isso escala bem até alguns milhares de linhas; depois pesa em três pontos:
1. **Payload e tempo até a primeira tela** (JSON inteiro, imagens de todos os modelos).
2. **Memória/CPU do navegador** (filtros e ordenação sobre o conjunto completo, principalmente no celular).
3. **KPIs e contadores** que dependem de varrer a lista no cliente (já mitigado: os KPIs principais vêm da API).

O DOM já é limitado (50 linhas por página), então o gargalo é dado, não renderização.

## Objetivos
- Listas continuam rápidas com dezenas de milhares de registros.
- Busca, filtros por coluna, ordenação e abas de status funcionam igual para a pessoa.
- Mudança compatível: quem chama sem parâmetros continua recebendo o array de hoje.

## Não objetivos
- Trocar react-query, orval ou a tabela (`DataTable`).
- Paginação infinita como padrão no desktop (tabela precisa de páginas e total).

## Abordagens
- **A. Paginação no servidor com envelope opt-in (recomendada).** `GET /products?page=1&limit=50&search=&sort=field:dir&status=…` devolve `{ items, total, page, limit }`; sem `page/limit` devolve o array de hoje. A `DataTable` ganha o modo `server` (`manualPagination/Sorting/Filtering`), com `placeholderData: keepPreviousData` para a página não piscar. Cada recurso ganha um repositório `findPage(query)` no TypeORM com `ILIKE` (busca) e `ORDER BY` em colunas permitidas (lista branca, nunca texto livre).
- **B. Cursor (keyset) + rolagem infinita.** Melhor para galerias e feeds; ruim para tabela (sem total, sem "ir para a página N"). Entra só na galeria mobile, depois da A.
- **C. Cache local (IndexedDB) com sincronização incremental.** Resolve leitura offline, mas duplica regras de filtro e complica consistência. Descartada por ora.

## Desenho da A
1. **Contrato (backend):** `PageQueryDto { page?, limit? (máx. 200), search?, sort? }` + filtros por recurso (status, datas, revendedora). `Paginated<T>` com `total`. Índices em `status`, `created_at` e nas colunas de busca/ordem mais usadas. Mudança aditiva: `npm run api:generate` regenera o cliente.
2. **Tabela (frontend):** prop `server={{ page, pageSize, sorting, filters, search, total }}` + callbacks; os estados já existem no TanStack Table. Debounce de 300 ms na busca. Abas de status viram filtro no servidor, com contagem por aba vinda de um endpoint de agregação (`/products/counts?...`).
3. **Cartões/galeria:** mesma API paginada; no celular, "carregar mais" com `useInfiniteQuery`.
4. **Exportação:** a exportação da tabela passa a pedir ao servidor (`/export`) em vez de usar as linhas carregadas.
5. **Ordem de entrega** (cada passo publicável): (i) produtos, (ii) vendas, (iii) devoluções/transferências/romaneios, (iv) cadastros pequenos (clientes, fornecedores, usuários, modelos) só se passarem de ~2 mil linhas.

## Riscos
- Filtros hoje feitos no cliente sobre campos derivados (nome do modelo, quem está com a peça) precisam virar `JOIN` no servidor.
- Contagens por aba e KPIs precisam usar o mesmo critério do filtro, ou os números divergem da lista.
- Mocks do frontend (`mocks/handlers.ts`) precisam falar o envelope.

## Decisão pendente de quem manda
Aprovar a abordagem A e a ordem (começar por produtos, que é a maior lista). Sem aprovação nada foi alterado no contrato da API.
