# Transferências e devoluções por item — design (implementado)

> **Status:** aprovado e implementado (banco, backend, telas, `docs/API.md`). Contestação de devolução (passo 5) implementada; KPIs de devolução e transferência ignoram registros/peças recusados ou cancelados; mock server atualizado.

## Problema
Hoje uma **transferência** move **uma** peça e uma **devolução** tem **um único status** para todas as peças. Na vida real a revendedora combina várias peças numa conversa só, a administradora pode barrar algumas e liberar outras, e a recebedora pode dizer "essa não era a combinada". Além disso, depois de recebida, a pessoa pode perceber um engano e precisa conseguir corrigir sem apagar o histórico.

## Objetivos
- Um registro com **várias peças**, com **decisão por peça**.
- Status do registro **calculado** a partir das peças (ninguém digita o status do registro).
- **Correção depois de feito** sem editar o passado (auditável).
- Mesma lógica para transferência e devolução (mesmo código de regra, textos diferentes).

## Não objetivos
- Editar um registro já enviado (quem errou cria outro).
- Reabrir uma peça recusada ou cancelada (idem: novo registro).

## Status
**Peça (item):** `PENDING` (aguardando), `ACCEPTED` (aceita), `REJECTED` (recusada), `CANCELLED` (cancelada), `DONE` (movida).

**Registro:**

| Status | Regra (calculado) |
|---|---|
| Pendente | nenhuma peça decidida |
| Cancelado | cancelado inteiro por quem criou ou pela admin (todas as peças canceladas) |
| Recusado | todas as peças `REJECTED` (ou `REJECTED` + `CANCELLED`, sem nenhuma aceita) |
| Parcialmente aceito | há peça aceita e há peça recusada/cancelada, ainda nada movido |
| Aceito | todas as peças restantes `ACCEPTED`, ainda nada movido |
| Feito (Transferido/Devolvido) | as peças aceitas foram movidas (`DONE`); as recusadas permanecem recusadas |

Enquanto houver peça `PENDING` o registro continua Pendente, mesmo que outras já tenham sido decididas (decisão parcial aparece no detalhe).

## Quem pode o quê
| Ação | Admin/Suporte | Criadora | Recebedora (só transferência) |
|---|---|---|---|
| Aceitar peça(s) | sim | não | não (aceite implícito: não recusar) |
| Recusar peça(s) | sim | não | sim, só peças do registro dirigido a ela |
| Cancelar peça(s) ou registro | sim | sim (antes de "feito") | não |
| Marcar como feito (move estoque) | sim | não | não |

Peça `REJECTED`/`CANCELLED` é definitiva: a correção é um **novo** registro com a peça certa.

## Correção depois de feito
Um registro "feito" **não é desfeito nem editado**. A correção é um **novo registro ligado ao original** (`correctsId`):
- **Transferência:** a recebedora (agora dona das peças) registra uma transferência de volta à doadora marcada como **correção**, escolhendo só as peças erradas. Segue o mesmo fluxo (admin aceita e marca como feita). No detalhe do original aparece "corrigido em #X" e no novo, "corrige #Y".
- **Devolução:** a peça já voltou ao estoque central. A correção é a admin **reenviar** a peça à revendedora por um romaneio (fluxo existente), com o motivo ligado à devolução original; a revendedora pode pedir isso por uma **contestação** (registro curto com o motivo) que a admin vê numa fila.
- O vínculo é só rastreabilidade; o estoque continua sendo movido apenas por registros "feitos".

## Modelo de dados
- `transfer_items(transfer_id, product_id, status, decided_by, decided_at, reason)` e `return_items(return_id, product_id, status, decided_by, decided_at, reason)`.
- `ownership_transfers` perde `product_id` (fica `from`, `to`, `transfer_date`, `corrects_id`, `status` calculado e gravado para filtros e abas).
- `returns` mantém `product_ids` por compatibilidade na transição e passa a ter `return_items`; `status` calculado e gravado.
- Migração: cada transferência antiga vira registro com 1 item; cada devolução antiga vira registro com os mesmos itens. Mapa: `PENDING→PENDING`, `APPROVED→ACCEPTED`, `FINISHED/RETURNED→DONE`, `CANCELLED→CANCELLED`.

## API
- `POST /ownership-transfers` e `POST /returns`: recebem `productIds[]`.
- `PATCH /…/{id}/items` com `{ decisions: [{ productId, status: ACCEPTED|REJECTED|CANCELLED, reason? }] }`.
- `PATCH /…/{id}/status` mantém `CANCELLED` (registro inteiro) e `DONE` (executar); os demais status do registro deixam de ser gravados à mão.
- Listagens paginadas devolvem `items[].products[]` com o status de cada peça e filtram por status calculado.

## Telas
- Criação de transferência com vários itens (mesmo seletor da devolução).
- Detalhe com a lista de peças, a decisão de cada uma e botões "aceitar tudo / recusar / cancelar" por peça ou em bloco.
- Aba de status ganha "Parcialmente aceito"; badges novos; notificações por mudança de status.
- Ação "Corrigir" no detalhe de registros feitos (abre o novo registro já ligado).

## Ordem de entrega
1. Domínio e banco: itens, cálculo do status, migração e testes de regra.
2. API de transferências (criar com várias peças, decisões por item, executar só as aceitas, correção).
3. API de devoluções (mesma regra).
4. Telas e paginação ajustadas; notificações; documentação.
5. Contestação de devolução (fila da admin).

## Riscos
- Migração mexe em dados: ensaiar em cópia do banco e manter `product_ids` durante a transição.
- A paginação recém-feita de transferências/devoluções muda de forma (itens por registro).
- KPIs de transferências/devoluções que contam registros passam a contar peças em alguns casos; revisar cada definição.

## Decisões a confirmar
1. A recebedora recusa peças (confirmado) e **não** aceita explicitamente: aceitar fica só com a admin.
2. Correção como **novo registro ligado** (transferência de volta; devolução por reenvio) em vez de desfazer o registro feito.
3. A contestação de devolução (passo 5) pode ficar para depois.
