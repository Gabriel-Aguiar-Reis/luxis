# KPIs no tema, valores na API e mobile — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pôr os KPIs no tema magenta, mostrar R$ em devoluções e modelo/preço em transferências (via API), pré-selecionar o cliente em "Nova venda" e deixar mobile/formulários em 1 coluna.

**Architecture:** Mudanças de API só aditivas nos DTOs/queries de KPI (NestJS + TypeORM raw queries); `backend/openapi.json` e o cliente orval são regenerados; o front consome os campos novos nos painéis; CSS troca os tokens `--kpi-*` por derivados do primário; grids de formulário viram `grid-cols-1` com `sm:` para telas maiores.

**Tech Stack:** NestJS, TypeORM, Jest (backend); Next.js, Tailwind 4, next-intl, orval, Vitest (frontend); Biome.

**Spec:** `docs/superpowers/specs/2026-12-03-kpi-tema-valores-mobile-design.md`

## Global Constraints

- Mudanças de API só aditivas: nenhum campo existente é removido ou muda de tipo.
- Valores monetários na API são `string` (como `salePrice`/`totalAmount` hoje); no front, formatar com `useFormatters().currency`.
- Depois de mexer em DTO/controller: `npm run api:generate` (raiz) e commitar `backend/openapi.json` + `frontend/src/api`.
- Mocks do front (`frontend/src/mocks/handlers.ts`) devolvem os mesmos campos novos.
- Textos novos em `frontend/src/messages/pt.json` e `en.json`.
- Verificação final: `npm run check`, `npm run typecheck`, `npm test -w backend`, `npm test -w frontend`.
- "Há mais tempo comigo" fica como está (API já envia `dateAcquired`).

## Review Focus

- Devolução sem peças ou período sem devoluções: `totalValue` = `"0.00"`, nunca `null`/`NaN`.
- Transferência cujo produto/modelo foi removido: `modelName` vem vazio/`null` sem derrubar a query; o front mostra o número de série.
- Cliente inexistente em `?customerId=`: formulário abre vazio, sem erro.
- Mobile 390px: nenhuma tela com rolagem horizontal (`dev:mobile-check`).
- Tema escuro: texto do KPI com contraste legível sobre `--kpi`.

---

### Task 1: Valor das devoluções na API (admin)

**Files:**
- Modify: `backend/src/modules/kpi/admin/application/dtos/return/return.dto.ts` (`ReturnProduct.salePrice: string`)
- Modify: `backend/src/modules/kpi/admin/application/dtos/return/return-with-reseller.dto.ts` (mesmo campo)
- Modify: `backend/src/modules/kpi/admin/application/dtos/return/total-returns-in-period.dto.ts` (`totalValue: string`)
- Modify: `backend/src/shared/infra/persistence/typeorm/kpi/admin/return-read-methods/{returns-in-period,returns-by-reseller,returns-by-reseller-id,total-returns-in-period}.ts`
- Test: `backend/test/unit/return/return-kpi-value.spec.ts`

**Interfaces:**
- Produces: `ReturnProduct.salePrice: string`; `TotalReturnsInPeriodDto.totalValue: string` (decimal com 2 casas, `"0.00"` sem devoluções).

- [ ] **Step 1: Escrever o teste** `returnsInPeriod_includes_salePrice_per_product` e `totalReturnsInPeriod_sums_salePrice_of_returned_products` (e `..._is_zero_without_returns`), com repositórios TypeORM em memória/mocados como os outros specs de `test/unit/return`. Assertions: produto devolvido de R$ 150,00 → `products[0].salePrice === '150.00'`; duas devoluções (150,00 + 80,50) → `totalValue === '230.50'`; sem devoluções → `'0.00'`.
- [ ] **Step 2: Rodar** `npm run test:unit -w backend -- return-kpi-value` — esperado: FAIL.
- [ ] **Step 3: Implementar.** Nos selects de produto, incluir `'product.sale_price::text as "salePrice"'` e mapeá-lo no `ReturnProduct`. Em `totalReturnsInPeriod`, somar `sale_price` dos `product_ids` das devoluções do período (`COALESCE(SUM(...),0)`, formatado com 2 casas) e devolver `totalValue`.
- [ ] **Step 4: Rodar o teste** — esperado: PASS.
- [ ] **Step 5: Commit** `feat(api): valor (salePrice/totalValue) nos KPIs de devolução do admin`.

### Task 2: Valor das devoluções da revendedora

**Files:**
- Create: `backend/src/modules/kpi/reseller/application/dtos/return/returns-value.dto.ts` (`ReturnsValueDto { totalValue: string }`)
- Create: `backend/src/modules/kpi/reseller/application/use-cases/return/get-returns-value-made-by-reseller.use-case.ts`
- Modify: `backend/src/modules/kpi/reseller/domain/repositories/return-read.repository.ts` (`returnsValueMadeByResellerId(resellerId: UUID, qParams: ParamsDto): Promise<string>`)
- Modify: `backend/src/shared/infra/persistence/typeorm/kpi/reseller/return-read.typeorm.repository.ts`
- Modify: `backend/src/modules/kpi/reseller/presentation/controllers/return-kpi.controller.ts` (`GET kpi/my-space/returns/value` → `ReturnsValueDto`), `reseller-kpi.module.ts` (registrar use case)
- Test: `backend/test/unit/return/reseller-returns-value.spec.ts`

**Interfaces:**
- Consumes: padrão de `baseWhere(qb, qParams, 'return.created_at')`.
- Produces: `GET /kpi/my-space/returns/value?start&end` → `{ totalValue: "230.50" }`; o endpoint `returns/count` não muda.

- [ ] **Step 1: Teste** `returnsValueMadeByResellerId_sums_only_own_returns_in_period` (duas devoluções da revendedora A somando `'230.50'`, uma da B ignorada) e `..._is_0.00_when_none`.
- [ ] **Step 2: Rodar** `npm run test:unit -w backend -- reseller-returns-value` — esperado: FAIL.
- [ ] **Step 3: Implementar** o método do repositório (query somando `products.sale_price` via `unnest(return.product_ids)`), use case e rota.
- [ ] **Step 4: Rodar** — esperado: PASS.
- [ ] **Step 5: Commit** `feat(api): valor das devoluções da revendedora`.

### Task 3: Modelo e preço nas transferências

**Files:**
- Modify: `backend/src/modules/ownership-transfer/application/dtos/ownership-transfer-with-serial.dto.ts` (`modelName: string | null`, `salePrice: string | null`)
- Modify: `backend/src/shared/infra/persistence/typeorm/kpi/admin/ownership-transfer-read-methods/{ownership-transfers-in-period,ownership-transfers-by-reseller-id,ownership-transfers-given-by-reseller-id,ownership-transfers-received-by-reseller-id}.ts` (LEFT JOIN `products` e `product_models`; select `product_model.name as "modelName"`, `product.sale_price::text as "salePrice"`)
- Modify: use cases/controllers de `kpi/admin/**/ownership-transfer` e `ownership-transfer` cujo retorno use o DTO acima (tipar com os campos novos)
- Test: `backend/test/unit/ownership-transfer/ownership-transfer-kpi-model.spec.ts`

**Interfaces:**
- Produces: itens de transferência com `serialNumber`, `modelName`, `salePrice` (os dois últimos `null` se o produto/modelo não existir mais).

- [ ] **Step 1: Teste** `transfersInPeriod_returns_modelName_and_salePrice` (esperado `modelName === 'Anel Solitário'`, `salePrice === '150.00'`) e `transfersInPeriod_keeps_row_when_product_was_removed` (linha presente, `modelName === null`).
- [ ] **Step 2: Rodar** `npm run test:unit -w backend -- ownership-transfer-kpi-model` — esperado: FAIL.
- [ ] **Step 3: Implementar** os JOINs nas quatro queries.
- [ ] **Step 4: Rodar** — esperado: PASS.
- [ ] **Step 5: Commit** `feat(api): modelo e preço nos KPIs de transferência`.

### Task 4: Regenerar contrato e mocks

**Files:**
- Modify (gerados): `backend/openapi.json`, `frontend/src/api/**`
- Modify: `frontend/src/mocks/handlers.ts` (devoluções com `salePrice`/`totalValue`; `/kpi/my-space/returns/value`; transferências com `modelName`/`salePrice`), `dev/mock-services/server.mjs` se ele devolver esses KPIs
- Modify: `frontend/src/hooks/use-kpis.ts` (`useReturnsValue(params: ParamsDto)` para a revendedora)

**Interfaces:**
- Produces: hook `useReturnsValue(params)` → `{ data?: ReturnsValueDto }`; tipos orval com os campos novos.

- [ ] **Step 1:** `npm run api:generate` na raiz; `git diff --stat` mostra só os campos novos e a rota nova.
- [ ] **Step 2:** Atualizar mocks e adicionar o hook. `npm run typecheck` — esperado: sem erros.
- [ ] **Step 3: Commit** `chore(api): regenera contrato e mocks com valores de devolução/transferência`.

### Task 5: Painéis com R$ e modelo/preço

**Files:**
- Modify: `frontend/src/components/dashboard/admin-dashboard.tsx`, `reseller-dashboard.tsx`
- Modify: `frontend/src/components/returns/returns-table.tsx`, `frontend/src/components/transfers/transfers-table.tsx` (exibir modelo/preço quando houver)
- Modify: `frontend/src/messages/pt.json`, `en.json` (chaves `Dashboard.units.*` e rótulos "valor devolvido")
- Test: `frontend/src/components/dashboard/dashboard-values.test.tsx`

**Interfaces:**
- Consumes: `TotalReturnsInPeriodDto.totalValue`, `ReturnProduct.salePrice`, `useReturnsValue`, itens de transferência com `modelName`/`salePrice`.

- [ ] **Step 1: Teste** `admin dashboard shows returned value in R$` (com `totalValue: '230.50'` aparece `R$ 230,50`) e `transfer row falls back to serial number when modelName is null`.
- [ ] **Step 2: Rodar** `npm test -w frontend -- dashboard-values` — esperado: FAIL.
- [ ] **Step 3: Implementar.** KPI/lista de devoluções: valor com `f.currency`, peças como hint; admin agrupa por revendedora somando `salePrice`; transferências mostram `modelName` (fallback `serialNumber`) e preço.
- [ ] **Step 4: Rodar** — esperado: PASS.
- [ ] **Step 5: Commit** `feat(frontend): painéis mostram valor das devoluções e modelo das transferências`.

### Task 6: "Nova venda" a partir do cliente

**Files:**
- Modify: `frontend/src/components/customers/customers-table.tsx:205` (`router.push(\`/my-space/sales/create?customerId=${customer.id}\`)`)
- Modify: `frontend/src/components/sales/sale-create-form.tsx` (ler `customerId` de `useSearchParams`; usar como `defaultValues.customerId` só se existir na lista de clientes)
- Test: `frontend/src/components/sales/sale-forms.test.tsx` (acrescentar)

- [ ] **Step 1: Teste** `preselects the customer from ?customerId` e `ignores an unknown customerId` (campo continua vazio, sem erro).
- [ ] **Step 2: Rodar** `npm test -w frontend -- sale-forms` — esperado: FAIL.
- [ ] **Step 3: Implementar** conforme os arquivos acima.
- [ ] **Step 4: Rodar** — esperado: PASS.
- [ ] **Step 5: Commit** `feat(frontend): nova venda a partir do cliente já preenche o cliente`.

### Task 7: KPIs no tema

**Files:**
- Modify: `frontend/src/styles/globals.css` (blocos `:root` e `.dark`, tokens `--kpi*`)

**Interfaces:**
- Produces: mesmos nomes de token (`--kpi`, `--kpi-foreground`, `--kpi-muted`, `--kpi-border`, `--kpi-accent`, `--kpi-accent-foreground`, `--kpi-accent-soft`, `--kpi-positive`, `--kpi-negative`), agora derivados do tema.

- [ ] **Step 1: Implementar.** Claro: `--kpi` = cartão levemente tingido do primário (matiz 323, L≈0.965, C≈0.012); `--kpi-accent: var(--primary)`; `--kpi-accent-foreground` = `--primary-foreground`; `--kpi-accent-soft` = primário a 14%; `--kpi-border` = `--border`. Escuro: `--kpi-accent` = `--chart-2` (mais luminoso), soft a 18%. `--kpi-positive`/`--kpi-negative` usam `--text-success`/`--text-destructive`. Manter a hierarquia de contraste atual.
- [ ] **Step 2: Verificar** visualmente claro/escuro no painel (`npm run dev:up`) e checar contraste ≥ 4.5:1 de `--kpi-foreground` e `--kpi-muted` sobre `--kpi`.
- [ ] **Step 3: Commit** `fix(frontend): KPIs usam as cores do tema`.

### Task 8: Formulários em 1 coluna e mobile

**Files:**
- Modify (grids de campos): `components/{sales/sale-create-form,shipments/shipment-create-dialog,shipments/shipments-dialog,products/product-dialog,suppliers/supplier-create-dialog,suppliers/supplier-dialog,models/model-dialog,transfers/transfer-create-dialog,transfers/transfer-dialog,returns/return-create-dialog,returns/return-dialog,batches/model-add-fields-dialog,settings/profile-form,settings/appearance-form}.tsx` — todo `grid-cols-2/3` de campos passa a `grid-cols-1 sm:grid-cols-2` (apenas pares naturais como DDD+telefone ou CEP+UF permanecem lado a lado no `sm:`)
- Modify: telas apontadas pelo `dev:mobile-check` com rolagem horizontal, alvo < 40px ou fonte < 16px nos campos
- Test: `dev/mobile-check.mjs` (já existe)

- [ ] **Step 1:** Rodar `npm run dev:up` e `npm run dev:mobile-check`; anotar os problemas por tela.
- [ ] **Step 2: Implementar** os ajustes de grid e os problemas listados.
- [ ] **Step 3: Rodar** `npm run dev:mobile-check` — esperado: zero problemas nas telas de ambos os perfis; conferir capturas em `dev/.mobile-report/` (KPIs, vendas/nova, clientes, devoluções).
- [ ] **Step 4: Commit** `fix(frontend): formulários em uma coluna no mobile e ajustes do mobile-check`.

### Task 9: Verificação final

- [ ] `npm run check && npm run typecheck && npm test -w backend && npm test -w frontend` — esperado: tudo passa.
- [ ] `npm run api:check` — esperado: sem diff (contrato em dia).
- [ ] Atualizar `docs/API.md` com os campos/rota novos; commit `docs: campos de valor nos KPIs`.
