# Promoções por peça (projeto 2a de 3 das campanhas sazonais)

Projeto 2 ("Campanha e preços reais") dividido em **2a** (este: promoção de/por por peça, com agendamento, quantidade limitada e vitrine) e **2b** (regras de carrinho: **cupom com limite de uso**, compre X leve Y, combos, primeira compra, desconto por quantidade ou valor; spec própria depois). Banner e tema da campanha são o projeto 3.

## Intenção

A administradora faz uma promoção real ("de R$ 240 por R$ 160"), com início e fim, às vezes com número limitado de peças, e a anuncia às revendedoras por fora (WhatsApp). O site mostra o preço promocional, o timer e quantas peças restam. O pedido nasce com o preço promocional calculado no servidor, e a promoção só é "gasta" quando a revendedora **confirma** o pedido.

## Decisões do dono (já tomadas)

- Se a promoção acaba (por tempo) entre o pedido e a confirmação, ela é **estendida** para aquele pedido.
- A quantidade limitada **só é consumida na confirmação**. Ao esgotar, a peça por aquele preço passa a esgotada.
- A cliente vê quantas peças há na região dela, quantas estão reservadas pelos pedidos em aberto e quantas restam.
- Pedido vem com preço promocional; a revendedora deve fechar o quanto antes.
- Só a administração mantém um preço antigo na confirmação (já existe, projeto 1).

## Objetivos

- Entidade de promoção com escopo, preço, janela de datas e limite opcional.
- Um único cálculo no `PricingService`: o preço do pedido, o preço de vitrine e o recálculo na confirmação usam a mesma função.
- Admin: página "Promoções" (DataTable + formulário em painel), com estado calculado (agendada, ativa, encerrada, esgotada).
- Site: de/por, selo, timer e "restam N" no card, na página da peça e no carrinho.
- Consumo atômico na confirmação, junto da criação da venda.

## Não-objetivos

- Regras de carrinho (2b), banner e tema (3), comissão de quem cede a peça, prazo de reserva automático (a reserva é só a contagem dos pedidos em aberto, sem expirar sozinha), promoção por cliente.

## Desenho (escolhas minhas, para você corrigir)

**Dados.** `promotions` (id, nome, tipo `FIXED_PRICE | PERCENT_OFF`, `starts_at`, `ends_at`, ativa/arquivada, criada por) e `promotion_targets` (promoção, alvo: `model_id` **ou** `category_id` **ou** todo o catálogo; valor: preço fixo ou percentual; `unit_limit` e `units_consumed` opcionais). Preço fixo só vale com alvo por modelo; categoria e catálogo todo só aceitam percentual e não têm limite. O limite é por modelo.

**Qual promoção vale.** Entre as ativas na data, vence o **menor preço final**; empate vai para a mais antiga. Modelo sem preço base > 0 continua indisponível. O preço final nunca passa do preço base.

**`PricingService`.** `quoteForCheckout` devolve por linha `unitPrice`, `basePrice`, `promotionId?`, `endsAt?`, `remaining?`. A vitrine usa a mesma resolução (leitura em lote por modelo). O item do pedido grava `unit_price` (já existe), `base_price` e `promotion_id`.

**Quantidade acima do que resta.** A promoção cobre no máximo `remaining` unidades. O excedente vira outra linha do mesmo modelo pelo preço normal (o pedido aceita duas linhas do mesmo modelo, diferenciadas por `promotion_id`; o construtor confere se há unicidade a ajustar). O carrinho mostra as duas linhas.

**Reservadas.** `reservadas` = unidades dos itens de pedidos NOVO ou CONTATADO com aquela `promotion_id`. `restam` = `unit_limit` − `units_consumed` − `reservadas`, nunca abaixo de zero. Na vitrine pública só aparece o número `restam` (nada de pedido, cliente ou revendedora).

**Na região da cliente.** Cliente logada com localização vê "N peças na sua região" (unidades em estoque das revendedoras dentro do raio das configurações, só a contagem, sem nome de revendedora). Sem localização, não aparece.

**Confirmação.** Dentro da transação da venda: para cada item com promoção, `UPDATE ... SET units_consumed = units_consumed + q WHERE units_consumed + q <= unit_limit`. Se a promoção expirou **por tempo**, vale para o pedido (extensão). Se o **limite** esgotou, o item volta ao preço atual, o diff da confirmação mostra a mudança (mecanismo do projeto 1), e a administração pode manter o preço do pedido. Confirmação parcial só consome as unidades que saem na venda; unidades retiradas não consomem.

**Admin.** Página "Promoções": lista com estado, janela, alvos e consumo (consumidas/reservadas/limite); formulário com escolha do alvo, tipo, valor, datas e limite, prévia do preço final de um modelo escolhido; encerrar antes do prazo e duplicar. Só administração cria e edita; revendedora vê a promoção no catálogo e nos pedidos.

## Cupom com limite de uso (previsto no 2b; o 2a já deixa a base)

Exemplo do dono: "as 300 primeiras a usar o cupom XPTO ganham XYZ". Escolhas minhas:

- Cupom = promoção **com código** que a cliente digita no carrinho. Tem janela de datas, `max_uses` (opcional) e `uses_consumed`, com a mesma regra da promoção por peça: **consome na confirmação**, de forma atômica (`UPDATE ... WHERE uses_consumed < max_uses`), e as "reservadas" são os pedidos em aberto com o cupom.
- A recompensa ("XYZ") é um **desconto** em percentual ou em reais, sobre o pedido todo ou sobre peças/categoria escolhidas. Brinde (peça de graça) fica de fora até alguém precisar.
- Um cupom por pedido; opcionalmente **um uso por cliente**. Cupom e promoção por peça se somam? Padrão: o cupom incide sobre o preço já promocional, e o preço final nunca fica abaixo de zero.
- O pedido grava o cupom e o desconto; o site mostra quantos usos restam. Se o limite esgotar antes da confirmação, vale a regra da promoção: o diff mostra a perda e só a administração mantém o desconto.

Para o 2a servir de base sem retrabalho: o contador consumido/limite e o consumo atômico ficam num serviço compartilhado (`UsageLimit`), usado pela promoção por peça agora e pelo cupom no 2b.

## Abordagens consideradas

- **A (escolhida):** módulo `promotion` com alvos e limite por alvo; `PricingService` resolve. Cobre o limite consumido atômico, as datas e o histórico, e o 2b entra como outro tipo de regra no mesmo serviço.
- **B:** campo "preço promocional" e datas no próprio modelo. Mais simples, mas não tem limite com consumo nem várias promoções nem histórico, e teria de ser refeito para o 2b.
- **C:** motor de regras genérico já com 2a e 2b. Resolve tudo de uma vez, mas é grande demais para um plano só e aumenta o risco no cálculo de preço.

## Em aberto para o construtor

- Índice e forma da leitura em lote do `restam` para a lista do catálogo (evitar N+1).
- Unicidade em `order_items` para aceitar duas linhas do mesmo modelo.
- Fuso das datas (usar o do site) e arredondamento de percentual (2 casas, para baixo).
- Textos pt-BR da vitrine, do admin e da Ajuda/tour.
