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
  AdminOrderPageDto,
  AdminOrderPageQueryDto,
  OrderStatusResponseDto,
  ResellerOrderPageDto,
  ResellerOrderPageQueryDto,
  UpdateOrderStatusDto
} from '@/modules/order/application/dtos/order.dto'
import { GetOrderPageUseCase } from '@/modules/order/application/use-cases/get-order-page.use-case'
import { GetMyOrdersUseCase } from '@/modules/order/application/use-cases/get-my-orders.use-case'
import { UpdateOrderStatusUseCase } from '@/modules/order/application/use-cases/update-order-status.use-case'
import { CheckPolicies } from '@/shared/infra/auth/decorators/check-policies.decorator'
import { CurrentUser } from '@/shared/infra/auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '@/shared/infra/auth/guards/jwt-auth.guard'
import { PoliciesGuard } from '@/shared/infra/auth/guards/policies.guard'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { ManageOrderPolicy } from '@/shared/infra/auth/policies/order/manage-order.policy'
import { ReadOrderPolicy } from '@/shared/infra/auth/policies/order/read-order.policy'
import { UpdateOrderPolicy } from '@/shared/infra/auth/policies/order/update-order.policy'

/** Rotas internas de pedidos (JWT interno: revendedora e administração). */
@ApiTags('Orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PoliciesGuard)
@Controller('orders')
export class OrderController {
  constructor(
    private readonly getMyOrdersUseCase: GetMyOrdersUseCase,
    private readonly getOrderPageUseCase: GetOrderPageUseCase,
    private readonly updateOrderStatusUseCase: UpdateOrderStatusUseCase
  ) {}

  @ApiOperation({
    summary:
      'My orders (reseller): newest first, optional status filter, with the customer contact',
    operationId: 'getMyOrders'
  })
  @ApiResponse({ status: 200, type: ResellerOrderPageDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Access denied' })
  @CheckPolicies(new ReadOrderPolicy())
  @HttpCode(200)
  @Get('my')
  async my(
    @CurrentUser() user: UserPayload,
    @Query() query: ResellerOrderPageQueryDto
  ): Promise<ResellerOrderPageDto> {
    return this.getMyOrdersUseCase.execute(user, query)
  }

  @ApiOperation({
    summary:
      'All orders (admin), filter by status, reseller, period and text search',
    operationId: 'getOrdersPage'
  })
  @ApiResponse({ status: 200, type: AdminOrderPageDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Access denied' })
  @CheckPolicies(new ManageOrderPolicy())
  @HttpCode(200)
  @Get('page')
  async page(
    @Query() query: AdminOrderPageQueryDto
  ): Promise<AdminOrderPageDto> {
    return this.getOrderPageUseCase.execute(query)
  }

  @ApiOperation({
    summary: 'Change an order status (owner reseller or admin)',
    description:
      'NEW → CONTACTED → CONFIRMED | LOST. Pedido de outra revendedora responde 404, igual a inexistente. CONTACTED/CONFIRMED coloca a cliente na carteira da revendedora.',
    operationId: 'updateOrderStatus'
  })
  @ApiResponse({ status: 200, type: OrderStatusResponseDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Access denied' })
  @ApiResponse({ status: 404, description: 'Pedido not found' })
  @ApiResponse({ status: 409, description: 'Invalid status transition' })
  @CheckPolicies(new UpdateOrderPolicy())
  @HttpCode(200)
  @Patch(':id/status')
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentUser() user: UserPayload
  ): Promise<OrderStatusResponseDto> {
    return this.updateOrderStatusUseCase.execute(user, id, dto.status)
  }
}
