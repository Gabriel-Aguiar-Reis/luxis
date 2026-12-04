import { ForbiddenException, Injectable } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { LogisticsSummaryDto } from '@/modules/shipment/application/dtos/logistics-summary.dto'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'

/** Dia no fuso do negócio (os registros guardam o horário em UTC). */
const DAY = (column: string) =>
  `to_char(${column} AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD')`
const SINCE = (column: string) =>
  `(${column} AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')::date >= date_trunc('month', CURRENT_DATE - interval '5 months')::date`

@Injectable()
export class GetLogisticsSummaryUseCase {
  constructor(private readonly dataSource: DataSource) {}

  async execute(user: UserPayload): Promise<LogisticsSummaryDto> {
    const isStaff = user.role === Role.ADMIN || user.role === Role.ASSISTANT
    if (!isStaff && user.role !== Role.RESELLER) {
      throw new ForbiddenException(
        'Você não tem permissão para consultar a logística.'
      )
    }
    // Revendedora: só o que é dela (romaneios e devoluções próprios;
    // transferências que enviou ou recebeu).
    // Revendedora: só o que é dela (romaneios e devoluções próprios;
    // transferências que enviou ou recebeu).
    const params: unknown[] = isStaff ? [] : [user.id]
    const and = (column: string) => (isStaff ? '' : `AND ${column} = $1`)
    const andTransfer = isStaff
      ? ''
      : 'AND (t.from_reseller_id = $1 OR t.to_reseller_id = $1)'
    const shipmentValue = `COALESCE(SUM((SELECT COALESCE(SUM(p.sale_price), 0) FROM products p WHERE p.id = ANY(s.product_ids))), 0)::text`
    const returnPieces = `COALESCE(SUM((SELECT COUNT(*) FROM return_items ri WHERE ri.return_id = r.id AND ri.status NOT IN ('REJECTED', 'CANCELLED'))), 0)::int`
    const transferValue = `COALESCE(SUM((SELECT COALESCE(SUM(p.sale_price), 0) FROM transfer_items ti JOIN products p ON p.id = ti.product_id WHERE ti.transfer_id = t.id AND ti.status = 'DONE')), 0)::text`

    const [shipDaily, shipStatus, retDaily, retStatus, trDaily, trStatus] =
      await Promise.all([
        this.dataSource.query(
          `SELECT ${DAY('s.created_at')} AS day, s.status AS status, COUNT(*)::int AS count,
                  COALESCE(SUM(cardinality(s.product_ids)), 0)::int AS pieces
             FROM shipments s WHERE ${SINCE('s.created_at')} ${and('s.reseller_id')}
            GROUP BY 1, 2 ORDER BY 1`,
          params
        ),
        this.dataSource.query(
          `SELECT s.status AS status, COUNT(*)::int AS count,
                  COALESCE(SUM(cardinality(s.product_ids)), 0)::int AS pieces,
                  ${shipmentValue} AS value
             FROM shipments s WHERE TRUE ${and('s.reseller_id')}
            GROUP BY 1`,
          params
        ),
        this.dataSource.query(
          `SELECT ${DAY('r.created_at')} AS day, r.status AS status, COUNT(*)::int AS count,
                  ${returnPieces} AS pieces
             FROM returns r WHERE ${SINCE('r.created_at')} ${and('r.reseller_id')}
            GROUP BY 1, 2 ORDER BY 1`,
          params
        ),
        this.dataSource.query(
          `SELECT r.status AS status, COUNT(*)::int AS count, ${returnPieces} AS pieces
             FROM returns r WHERE TRUE ${and('r.reseller_id')}
            GROUP BY 1`,
          params
        ),
        this.dataSource.query(
          `SELECT to_char(t.transfer_date, 'YYYY-MM-DD') AS day, t.status AS status,
                  COUNT(*)::int AS count, ${transferValue} AS value
             FROM ownership_transfers t
            WHERE t.transfer_date >= date_trunc('month', CURRENT_DATE - interval '5 months')::date ${andTransfer}
            GROUP BY 1, 2 ORDER BY 1`,
          params
        ),
        this.dataSource.query(
          `SELECT t.status AS status, t.from_reseller_id AS "fromResellerId",
                  t.to_reseller_id AS "toResellerId", COUNT(*)::int AS count
             FROM ownership_transfers t WHERE TRUE ${andTransfer}
            GROUP BY 1, 2, 3`,
          params
        )
      ])
    return {
      shipments: { daily: shipDaily, byStatus: shipStatus },
      returns: { daily: retDaily, byStatus: retStatus },
      transfers: { daily: trDaily, byStatus: trStatus }
    }
  }
}
