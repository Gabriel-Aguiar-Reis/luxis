import { Inject, Injectable } from '@nestjs/common'
import { LeadKpiSummaryDto } from '@/modules/kpi/admin/application/dtos/lead/lead-kpi.dto'
import { LeadReadRepository } from '@/modules/kpi/admin/domain/repositories/lead-read.repository'
import { ParamsDto } from '@/shared/common/dtos/params.dto'

@Injectable()
export class GetLeadKpiSummaryUseCase {
  constructor(
    @Inject('LeadReadRepository')
    private readonly leadReadRepo: LeadReadRepository
  ) {}

  async execute(qParams: ParamsDto): Promise<LeadKpiSummaryDto> {
    return this.leadReadRepo.summary(qParams)
  }
}
