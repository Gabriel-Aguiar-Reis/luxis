import { ProductStatus } from '@/modules/product/domain/enums/product-status.enum'
import { OpenBlocker } from '@/modules/quality/domain/services/open-blockers'

export interface BlockerResult {
  blocker: OpenBlocker | null
  status: ProductStatus
}

type Queryable = { query: (sql: string, params?: unknown[]) => Promise<any> }

/**
 * Consulta única (a mesma de `open` e da abertura em lote): para cada peça, o
 * primeiro motivo que a impede de ganhar ocorrência, ou null se está livre.
 * Precedência = ordem de OPEN_BLOCKERS. Peça inexistente não aparece no mapa.
 */
export async function findOpenBlockers(
  db: Queryable,
  productIds: string[]
): Promise<Map<string, BlockerResult>> {
  const rows: {
    id: string
    status: ProductStatus
    blocker: OpenBlocker | null
  }[] = await db.query(
    `SELECT p.id, p.status,
              CASE
                WHEN EXISTS (SELECT 1 FROM quality_occurrences q
                              WHERE q.product_id = p.id AND q.status = 'OPEN')
                  THEN 'ALREADY_OPEN'
                WHEN p.status <> 'IN_STOCK' THEN 'NOT_IN_STOCK'
                WHEN s.id IS NULL THEN 'NO_SUPPLIER'
                WHEN EXISTS (SELECT 1 FROM shipments sh
                              WHERE sh.status IN ('PENDING', 'APPROVED')
                                AND p.id = ANY(sh.product_ids))
                  THEN 'IN_PENDING_SHIPMENT'
                WHEN EXISTS (SELECT 1 FROM sales sa
                              WHERE sa.status = 'PENDING'
                                AND p.id = ANY(sa.product_ids))
                  THEN 'IN_PENDING_SALE'
              END AS blocker
         FROM products p
         LEFT JOIN batches b ON b.id = p.batch_id
         LEFT JOIN suppliers s ON s.id = b.supplier_id
        WHERE p.id = ANY($1::uuid[])`,
    [productIds]
  )
  return new Map(
    rows.map((r) => [r.id, { blocker: r.blocker, status: r.status }])
  )
}
