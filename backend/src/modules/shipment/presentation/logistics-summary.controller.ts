import { Controller, Get, HttpCode, UseGuards } from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags
} from '@nestjs/swagger'
import { LogisticsSummaryDto } from '@/modules/shipment/application/dtos/logistics-summary.dto'
import { GetLogisticsSummaryUseCase } from '@/modules/shipment/application/use-cases/get-logistics-summary.use-case'
import { CheckPolicies } from '@/shared/infra/auth/decorators/check-policies.decorator'
import { CurrentUser } from '@/shared/infra/auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '@/shared/infra/auth/guards/jwt-auth.guard'
import { PoliciesGuard } from '@/shared/infra/auth/guards/policies.guard'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { ReadShipmentPolicy } from '@/shared/infra/auth/policies/shipment/read-shipment.policy'

@ApiTags('Shipments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PoliciesGuard)
@Controller('logistics-summary')
export class LogisticsSummaryController {
  constructor(private readonly useCase: GetLogisticsSummaryUseCase) {}

  @ApiOperation({
    summary:
      'Shipments, returns and transfers aggregated by month and status (for KPIs)',
    operationId: 'getLogisticsSummary'
  })
  @ApiResponse({ status: 200, type: LogisticsSummaryDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Access denied' })
  @CheckPolicies(new ReadShipmentPolicy())
  @HttpCode(200)
  @Get()
  async get(@CurrentUser() user: UserPayload) {
    return await this.useCase.execute(user)
  }
}
