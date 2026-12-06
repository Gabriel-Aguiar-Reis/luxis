STATUS: DONE

# Estado da execução — Promoções por peça (projeto 2a de 3 das campanhas sazonais)

> Plano: `2026-12-06-promocoes.md`. Spec: `../specs/2026-12-06-promocoes-design.md`.

- **Branch:** `feat/promocoes` (de `main`, 2026-12-06)
- **Última atualização:** 2026-12-06 (tarefa 9: seeds, documentação, Ajuda, tour e verificação final)

## Tarefas

| ID | Tarefa | Status | Notas |
|---|---|---|---|
| 1 | Esquema, entidades e `consumeUsage` | DONE | Migração `1789081900000`; gatilhos plpgsql |
| 2 | Resolução pura do preço | DONE | Menor preço final; empate vai para a mais antiga |
| 3 | Repositório e `PricingService` com promoções | DONE | Leitura em lote, sem N+1 |
| 4 | Pedido grava preço base e promoção por item | DONE | Duas linhas do mesmo modelo quando passa do que resta |
| 5 | Confirmação consome o limite | DONE | Extensão por tempo, fallback ao preço base no limite |
| 6 | API pública (catálogo e região) e API admin | DONE | `remaining` público; contagem na região só agregada |
| 7 | Admin: página Promoções | DONE | Só administração; encerrar e duplicar |
| 8 | Site: vitrine, peça, drawer e carrinho | DONE | |
| 9 | Seeds, documentação, Ajuda (pt/en), tour, termos, verificação | DONE | Resultados em `.superpowers/sdd/2026-12-06-promocoes/task-9-report.md` |

## Decisões aceitas

- **Limite esgotado antes da confirmação:** o item volta ao **preço base** (fallback); o diff da confirmação mostra a mudança.
- **Fim por tempo antes da confirmação:** a promoção é **estendida** para aquele pedido.
- **Limite só por modelo.** Categoria e catálogo todo só aceitam percentual e não têm limite.
- **Reservas** são os itens de pedidos `NEW` ou `CONTACTED`; não expiram sozinhas.
- **Janelas** em `timestamptz`; o estado é calculado na leitura, nunca gravado.
- **Preço mantido pela administração** continua exigindo motivo (projeto 1).

## Riscos e limites aceitos

- **Regras que dependem do tipo em gatilhos plpgsql (T1).** Preço fixo só por modelo e percentual até 100 vivem em gatilho, porque o tipo está em outra tabela; mudanças futuras no tipo exigem migração do gatilho.
- **Prévia ignora reservas alheias.** A prévia da confirmação não desconta as reservas dos outros pedidos; só o consumo real, na confirmação, decide.
- **Consumo antes do CAS pode contar a mais, de forma transitória.** Se o mesmo pedido for confirmado duas vezes ao mesmo tempo, o consumo pode ser contado a mais por um instante (a venda sai uma só).
- **Preço mantido pela administração pode vender acima do limite, sem contar.** A unidade sai com o preço promocional, fora do contador.
- **`duplicate` devolve um rascunho não salvo**, sem datas; nada é gravado até um `POST`.
- **`remaining` público pode atrasar cerca de 6 minutos** (cache de 60 s no servidor mais até 5 min de CDN).
- **Reserva sem prazo automático:** um pedido esquecido segura unidades até ser confirmado, perdido ou expirado (14 dias).

## Fora deste projeto

- **Projeto 2b:** cupom com limite de uso, compre X leve Y, combos, primeira compra, desconto por quantidade ou valor. O contador consumido/limite fica pronto para o cupom reaproveitar.
- **Comissão da revendedora que cede a peça:** continua em aberto (a Ajuda avisa).
- Projeto 3: banner, timers, tema e cores do site.

## Pendências humanas

- Revisão jurídica (H4) dos termos, que agora citam preço promocional e o limite de peças, e da nota de LGPD sobre a contagem de peças na região.
