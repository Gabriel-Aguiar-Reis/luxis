import { holdingOrderSql } from '@/shared/infra/persistence/typeorm/usage-limit'

/**
 * Regra única da reserva de promoção, por alvo `t`: unidades (menos retiradas)
 * de pedidos CONTACTED, e de pedidos NEW criados há menos de 48 horas. O pedido
 * não expira nem muda de preço; vencido o prazo, só deixa de segurar saldo
 * (volta a segurar se for para CONTACTED). Confirmado já está em `units_consumed`.
 * `nowParam` é o placeholder do instante atual; `andWhere`, um filtro a mais.
 */
export const reservedUnitsSql = (nowParam: string, andWhere = ''): string =>
  `COALESCE((
    SELECT SUM(oi.quantity - oi.retired_quantity)
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
     WHERE oi.promotion_target_id = t.id
       AND ${holdingOrderSql(`${nowParam}::timestamptz`)}
       ${andWhere}
  ), 0)::int`
