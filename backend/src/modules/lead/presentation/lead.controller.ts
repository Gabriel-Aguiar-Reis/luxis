import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards
} from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags
} from '@nestjs/swagger'
import {
  AdminLeadPageDto,
  AdminLeadPageQueryDto,
  LeadStatusResponseDto,
  ResellerLeadPageDto,
  ResellerLeadPageQueryDto,
  UpdateLeadStatusDto
} from '@/modules/lead/application/dtos/lead.dto'
import { GetLeadPageUseCase } from '@/modules/lead/application/use-cases/get-lead-page.use-case'
import { GetMyLeadsUseCase } from '@/modules/lead/application/use-cases/get-my-leads.use-case'
import { UpdateLeadStatusUseCase } from '@/modules/lead/application/use-cases/update-lead-status.use-case'
import { CheckPolicies } from '@/shared/infra/auth/decorators/check-policies.decorator'
import { CurrentUser } from '@/shared/infra/auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '@/shared/infra/auth/guards/jwt-auth.guard'
import { PoliciesGuard } from '@/shared/infra/auth/guards/policies.guard'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { ManageLeadPolicy } from '@/shared/infra/auth/policies/lead/manage-lead.policy'
import { ReadLeadPolicy } from '@/shared/infra/auth/policies/lead/read-lead.policy'
import { UpdateLeadPolicy } from '@/shared/infra/auth/policies/lead/update-lead.policy'

/** Rotas internas de leads (JWT interno: revendedora e administração). */
@ApiTags('Leads')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PoliciesGuard)
@Controller('leads')
export class LeadController {
  constructor(
    private readonly getMyLeadsUseCase: GetMyLeadsUseCase,
    private readonly getLeadPageUseCase: GetLeadPageUseCase,
    private readonly updateLeadStatusUseCase: UpdateLeadStatusUseCase
  ) {}

  @ApiOperation({
    summary:
      'My leads (reseller): newest first, optional status filter, with the customer contact',
    operationId: 'getMyLeads'
  })
  @ApiResponse({ status: 200, type: ResellerLeadPageDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Access denied' })
  @CheckPolicies(new ReadLeadPolicy())
  @HttpCode(200)
  @Get('my')
  async my(
    @CurrentUser() user: UserPayload,
    @Query() query: ResellerLeadPageQueryDto
  ): Promise<ResellerLeadPageDto> {
    return this.getMyLeadsUseCase.execute(user, query)
  }

  @ApiOperation({
    summary:
      'All leads (admin), filter by status, reseller, period and text search',
    operationId: 'getLeadsPage'
  })
  @ApiResponse({ status: 200, type: AdminLeadPageDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Access denied' })
  @CheckPolicies(new ManageLeadPolicy())
  @HttpCode(200)
  @Get('page')
  async page(@Query() query: AdminLeadPageQueryDto): Promise<AdminLeadPageDto> {
    return this.getLeadPageUseCase.execute(query)
  }

  @ApiOperation({
    summary: 'Change a lead status (owner reseller or admin)',
    description:
      'NEW → CONTACTED → SOLD | LOST. Lead de outra revendedora responde 404, igual a inexistente. CONTACTED/SOLD coloca a cliente na carteira da revendedora.',
    operationId: 'updateLeadStatus'
  })
  @ApiResponse({ status: 200, type: LeadStatusResponseDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Access denied' })
  @ApiResponse({ status: 404, description: 'Lead not found' })
  @ApiResponse({ status: 409, description: 'Invalid status transition' })
  @CheckPolicies(new UpdateLeadPolicy())
  @HttpCode(200)
  @Patch(':id/status')
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLeadStatusDto,
    @CurrentUser() user: UserPayload
  ): Promise<LeadStatusResponseDto> {
    return this.updateLeadStatusUseCase.execute(user, id, dto.status)
  }
}
