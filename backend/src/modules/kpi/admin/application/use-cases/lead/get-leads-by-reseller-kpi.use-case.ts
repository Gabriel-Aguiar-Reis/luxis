import { Inject, Injectable } from '@nestjs/common'
import { LeadsByResellerDto } from '@/modules/kpi/admin/application/dtos/lead/lead-kpi.dto'
import { LeadReadRepository } from '@/modules/kpi/admin/domain/repositories/lead-read.repository'
import { ParamsDto } from '@/shared/common/dtos/params.dto'

@Injectable()
export class GetLeadsByResellerUseCase {
  constructor(
    @Inject('LeadReadRepository')
    private readonly leadReadRepo: LeadReadRepository
  ) {}

  async execute(qParams: ParamsDto): Promise<LeadsByResellerDto[]> {
    return this.leadReadRepo.byReseller(qParams)
  }
}
