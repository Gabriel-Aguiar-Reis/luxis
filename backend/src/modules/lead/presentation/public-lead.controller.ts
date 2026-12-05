import {
  Body,
  Controller,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards
} from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import {
  CreateLeadDto,
  PublicLeadDto
} from '@/modules/lead/application/dtos/lead.dto'
import { CreateLeadUseCase } from '@/modules/lead/application/use-cases/create-lead.use-case'
import { MarkLeadWaOpenedUseCase } from '@/modules/lead/application/use-cases/mark-lead-wa-opened.use-case'
import { CookieOriginGuard } from '@/shared/infra/auth/customer/cookie-origin.guard'
import {
  CustomerDailyLimit,
  CustomerDailyLimitGuard
} from '@/shared/infra/auth/customer/customer-daily-limit.guard'
import { CurrentCustomer } from '@/shared/infra/auth/customer/current-customer.decorator'
import { CustomerAuthGuard } from '@/shared/infra/auth/customer/customer-auth.guard'
import { CustomerPrincipal } from '@/shared/infra/auth/customer/customer-principal'
import { Public } from '@/shared/infra/auth/decorators/public.decorator'

/**
 * Leads do site (cliente logada pelo Cognito). Sem prefixo global: o caminho
 * completo vive aqui. Guard de cliente (cookie ou Bearer) + conferência de
 * `Origin` nos POST/PATCH por cookie (CSRF). A resposta traz só código, link
 * do WhatsApp e quem atende: nada de nome, número cru, distância ou id.
 */
@ApiTags('public')
@Public()
@Throttle({ default: { limit: 20, ttl: 60000 } })
@UseGuards(CustomerAuthGuard, CookieOriginGuard)
@Controller('public/v1/leads')
export class PublicLeadController {
  constructor(
    private readonly createLeadUseCase: CreateLeadUseCase,
    private readonly markWaOpenedUseCase: MarkLeadWaOpenedUseCase
  ) {}

  @ApiOperation({
    summary:
      'Request contact about a catalog item (creates the lead and routes it)',
    description:
      'Idempotente por cliente + peça em 10 minutos. Exige perfil completo (409 PROFILE_INCOMPLETE).',
    operationId: 'createPublicLead'
  })
  @ApiResponse({ status: 201, type: PublicLeadDto })
  @ApiResponse({ status: 401, description: 'Not authenticated' })
  @ApiResponse({ status: 403, description: 'Origin not allowed' })
  @ApiResponse({
    status: 404,
    description: 'Item not published or unavailable'
  })
  @ApiResponse({ status: 409, description: 'PROFILE_INCOMPLETE' })
  @ApiResponse({ status: 429, description: 'Too many requests (daily limit)' })
  @UseGuards(CustomerDailyLimitGuard)
  @CustomerDailyLimit('leads')
  @HttpCode(201)
  @Post()
  async create(
    @Body() dto: CreateLeadDto,
    @CurrentCustomer() customer: CustomerPrincipal
  ): Promise<PublicLeadDto> {
    return this.createLeadUseCase.execute(customer, dto.slug)
  }

  @ApiOperation({
    summary: 'Mark that the customer opened WhatsApp for this lead',
    operationId: 'markPublicLeadWaOpened'
  })
  @ApiResponse({ status: 204, description: 'Marked (first time only)' })
  @ApiResponse({ status: 401, description: 'Not authenticated' })
  @ApiResponse({ status: 404, description: 'Lead not found' })
  @HttpCode(204)
  @Patch(':code/wa-opened')
  async waOpened(
    @Param('code') code: string,
    @CurrentCustomer() customer: CustomerPrincipal
  ): Promise<void> {
    await this.markWaOpenedUseCase.execute(customer, code)
  }
}
