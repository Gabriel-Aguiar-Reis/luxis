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
  OrderDetailDto,
  OrderStatusResponseDto,
  SetOrderItemAvailabilityDto,
  ResellerOrderPageDto,
  ResellerOrderPageQueryDto,
  UpdateOrderStatusDto
} from '@/modules/order/application/dtos/order.dto'
import { GetOrderPageUseCase } from '@/modules/order/application/use-cases/get-order-page.use-case'
import { GetMyOrdersUseCase } from '@/modules/order/application/use-cases/get-my-orders.use-case'
import { GetOrderUseCase } from '@/modules/order/application/use-cases/get-order.use-case'
import { SetOrderItemAvailabilityUseCase } from '@/modules/order/application/use-cases/set-order-item-availability.use-case'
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
    private readonly updateOrderStatusUseCase: UpdateOrderStatusUseCase,
    private readonly getOrderUseCase: GetOrderUseCase,
    private readonly setItemAvailabilityUseCase: SetOrderItemAvailabilityUseCase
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

  @ApiOperation({
    summary: 'Order detail (owner reseller or admin)',
    description:
      'Itens com preço e conferência. Pedido de outra revendedora responde 404, igual a inexistente. `nearby` só vem nos itens MISSING (outras revendedoras do raio da cliente, com nome e peças).',
    operationId: 'getOrder'
  })
  @ApiResponse({ status: 200, type: OrderDetailDto })
  @ApiResponse({ status: 400, description: 'Invalid id' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Access denied' })
  @ApiResponse({ status: 404, description: 'Pedido not found' })
  @CheckPolicies(new ReadOrderPolicy())
  @HttpCode(200)
  @Get(':id')
  async detail(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: UserPayload
  ): Promise<OrderDetailDto> {
    return this.getOrderUseCase.execute(user, id)
  }

  @ApiOperation({
    summary: 'Mark whether the reseller has an order item (owner or admin)',
    description:
      'Muda só `availability` do item (UNKNOWN, HAVE ou MISSING) e devolve o detalhe atualizado. Pedido de outra revendedora ou item que não é do pedido respondem 404.',
    operationId: 'setOrderItemAvailability'
  })
  @ApiResponse({ status: 200, type: OrderDetailDto })
  @ApiResponse({ status: 400, description: 'Invalid availability or id' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Access denied' })
  @ApiResponse({ status: 404, description: 'Pedido or item not found' })
  @CheckPolicies(new UpdateOrderPolicy())
  @HttpCode(200)
  @Patch(':id/items/:itemId/availability')
  async setItemAvailability(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: SetOrderItemAvailabilityDto,
    @CurrentUser() user: UserPayload
  ): Promise<OrderDetailDto> {
    return this.setItemAvailabilityUseCase.execute(
      user,
      id,
      itemId,
      dto.availability
    )
  }
}
