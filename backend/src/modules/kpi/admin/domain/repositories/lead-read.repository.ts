import {
  LeadKpiSummaryDto,
  LeadsByResellerDto
} from '@/modules/kpi/admin/application/dtos/lead/lead-kpi.dto'
import { ParamsDto } from '@/shared/common/dtos/params.dto'

export abstract class LeadReadRepository {
  /** Totais do período: conversão, tempo até o contato e % na administração. */
  abstract summary(qParams: ParamsDto): Promise<LeadKpiSummaryDto>
  /** Leads recebidos, vendidos e tempo até o contato por revendedora. */
  abstract byReseller(qParams: ParamsDto): Promise<LeadsByResellerDto[]>
}
