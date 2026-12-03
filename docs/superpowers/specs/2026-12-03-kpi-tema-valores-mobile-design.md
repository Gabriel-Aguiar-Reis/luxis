# KPIs no tema, valores na API e mobile — design (aprovado)

## Intenção
Os KPIs do novo painel usam coral/cinza próprios (matiz 21) e destoam do tema magenta (matiz 323). Além disso, o painel mostra contagem de peças onde deveria mostrar R$, e mobile/formulários precisam de ajuste.

## Objetivos
- KPIs derivados dos tokens do tema (`--primary`, `--chart-*`), claro e escuro, mantendo a hierarquia atual.
- API com valor (R$) em devoluções e modelo + preço em transferências; painel usa isso.
- "Nova venda" a partir de um cliente abre o formulário com o cliente preenchido.
- Mobile (390px) sem rolagem horizontal; formulários em 1 coluna no mobile (mais linhas, menos colunas).

## Não objetivos
- Não mexer em "Há mais tempo comigo": o backend já envia `dateAcquired` e o painel já usa.
- Não remover campos existentes da API (mudanças só aditivas).

## Restrições
- Mudanças de API aditivas; regenerar `backend/openapi.json` e o cliente orval (`npm run api:generate`).
- Mocks do front (`frontend/src/mocks/handlers.ts`) e mock do dev acompanham os novos campos.

## Abordagens
Para os dados: (A) campos aditivos nos DTOs de KPI existentes — escolhida; (B) endpoints novos de valor — duplica rotas; (C) o front junta devoluções/transferências com produtos — N chamadas extras. Para as cores: derivar os `--kpi-*` do primário via oklch (escolhida) vs. manter paleta separada.

## Design
1. Backend: `ReturnProduct.salePrice`; `TotalReturnsInPeriodDto.totalValue`; reseller returns count mantém número e ganha endpoint/campo de valor aditivo; `OwnershipTransferWithSerialDto` e DTOs de KPI de transferência ganham `modelName` e `salePrice`; total do período ganha `totalValue`.
2. Front: painéis admin/revendedora exibem R$ em devoluções e modelo/preço em transferências.
3. Front: `sales/create?customerId=` pré-seleciona o cliente; botão "Nova venda" em clientes passa o id.
4. CSS: tokens `--kpi-*` derivados do tema.
5. Mobile/forms: grids de formulário `grid-cols-1` por padrão, `sm:` para mais colunas; checar com `dev/mobile-check.mjs`.

## Ajustes feitos na implementação
- Transferências: o dado de modelo/preço foi para `GET /ownership-transfers` (a listagem usada pela UI). Os endpoints de KPI de transferência só devolvem ids e não foram alterados; também não há `totalValue` de transferências (o total devolve só um número e mudar o tipo quebraria o contrato). O card "Transferências" do admin segue com a contagem.
- Revendedora: a rota de valor é `POST /kpi/my-space/returns/value` (o `count` já é POST).
- Agregados de devolução (total e valor) ignoram `limit`/`page`.

## Deixado ao implementador
Nomes exatos dos campos de valor no reseller; ajustes finos de espaçamento.
