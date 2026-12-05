import { Controller, Get, HttpCode, Query } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'
import {
  LeadKpiSummaryDto,
  LeadsByResellerDto
} from '@/modules/kpi/admin/application/dtos/lead/lead-kpi.dto'
import { GetLeadKpiSummaryUseCase } from '@/modules/kpi/admin/application/use-cases/lead/get-lead-kpi-summary-kpi.use-case'
import { GetLeadsByResellerUseCase } from '@/modules/kpi/admin/application/use-cases/lead/get-leads-by-reseller-kpi.use-case'
import { ParamsDto } from '@/shared/common/dtos/params.dto'
import { AdminKpiEndpoint } from '@/shared/infra/auth/decorators/admin-kpi-endpoint.decorator'
import { CustomLogger } from '@/shared/infra/logging/logger.service'

@ApiTags('Admins KPIs - Leads')
@AdminKpiEndpoint()
@Controller('kpi/admin/leads')
export class AdminLeadKpiController {
  constructor(
    private readonly logger: CustomLogger,
    private readonly getLeadKpiSummaryUseCase: GetLeadKpiSummaryUseCase,
    private readonly getLeadsByResellerUseCase: GetLeadsByResellerUseCase
  ) {}

  @ApiOperation({
    summary: 'Get Lead KPI Summary',
    description:
      'Conversão (SOLD / recebidos), tempo médio até o primeiro contato e % que caiu na administração. Período opcional (start/end) sobre a data de criação do lead.',
    operationId: 'getLeadKpiSummary'
  })
  @ApiResponse({
    status: 200,
    description: 'Lead KPI summary returned successfully',
    type: LeadKpiSummaryDto
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Access denied' })
  @HttpCode(200)
  @Get('summary')
  async getSummary(@Query() qParams: ParamsDto) {
    this.logger.log('Get Lead KPI Summary', 'AdminKpiController')
    return this.getLeadKpiSummaryUseCase.execute(qParams)
  }

  @ApiOperation({
    summary: 'Get Leads By Reseller',
    operationId: 'getLeadsByReseller'
  })
  @ApiResponse({
    status: 200,
    description: 'Leads by reseller returned successfully',
    type: [LeadsByResellerDto]
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Access denied' })
  @HttpCode(200)
  @Get('by-reseller')
  async getByReseller(@Query() qParams: ParamsDto) {
    this.logger.log('Get Leads By Reseller', 'AdminKpiController')
    return this.getLeadsByResellerUseCase.execute(qParams)
  }
}
