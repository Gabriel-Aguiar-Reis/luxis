import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException
} from '@nestjs/common'
import { UUID } from 'crypto'
import { DataSource, EntityManager, In } from 'typeorm'
import { UpdateSaleStatusDto } from '@/modules/sale/application/dtos/update-sale-status.dto'
import { Sale } from '@/modules/sale/domain/entities/sale.entity'
import { SaleStatus } from '@/modules/sale/domain/enums/sale-status.enum'
import { SaleStatusManager } from '@/modules/sale/domain/services/sale-status-manager.service'
import { ProductStatus } from '@/modules/product/domain/enums/product-status.enum'
import { Role } from '@/modules/user/domain/enums/user-role.enum'
import { UserPayload } from '@/shared/infra/auth/interfaces/user-payload.interface'
import { InventoryStock } from '@/shared/infra/persistence/typeorm/inventory/inventory-stock.helper'
import { ProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product/product.typeorm.entity'
import { SaleMapper } from '@/shared/infra/persistence/typeorm/sale/mappers/sale.mapper'
import { SaleProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/sale/sale-product.typeorm.entity'
import { SaleTypeOrmEntity } from '@/shared/infra/persistence/typeorm/sale/sale.typeorm.entity'
import { UserTypeOrmEntity } from '@/shared/infra/persistence/typeorm/user/user.typeorm.entity'

/** Status que só podem ser alcançados por fluxos próprios (confirmar / pagar parcela). */
const STATUS_ONLY_VIA_DEDICATED_FLOW = [
  SaleStatus.CONFIRMED,
  SaleStatus.INSTALLMENTS_PAID
]

@Injectable()
export class UpdateSaleStatusUseCase {
  constructor(
    @Inject('DataSource')
    private readonly dataSource: DataSource
  ) {}

  async execute(
    id: UUID,
    dto: UpdateSaleStatusDto,
    user: UserPayload
  ): Promise<Sale> {
    return await this.dataSource.transaction(async (manager) => {
      const saleEntity = await manager.findOne(SaleTypeOrmEntity, {
        where: { id },
        lock: { mode: 'pessimistic_write' }
      })
      if (!saleEntity) {
        throw new NotFoundException('Venda não encontrada.')
      }

      if (user.role === Role.RESELLER && saleEntity.resellerId !== user.id) {
        throw new ForbiddenException(
          'Você não tem permissão para alterar esta venda.'
        )
      }

      const saleProducts = await manager.find(SaleProductTypeOrmEntity, {
        where: { saleId: saleEntity.id },
        order: { position: 'ASC' }
      })
      const sale = SaleMapper.toDomain(
        saleEntity,
        saleProducts.map((saleProduct) => saleProduct.productId)
      )

      if (STATUS_ONLY_VIA_DEDICATED_FLOW.includes(dto.status)) {
        throw new BadRequestException(
          'Este status não pode ser definido manualmente. Para concluir a venda use a confirmação e, para registrar pagamentos, use o pagamento de parcelas.'
        )
      }

      if (
        sale.status === SaleStatus.PENDING &&
        dto.status !== SaleStatus.CANCELLED
      ) {
        throw new BadRequestException(
          'Uma venda pendente só pode ser cancelada ou confirmada.'
        )
      }

      if (!SaleStatusManager.canTransition(sale.status, dto.status)) {
        throw new BadRequestException('Transição de status inválida.')
      }

      const wasConfirmed = sale.status !== SaleStatus.PENDING
      if (dto.status === SaleStatus.CANCELLED && wasConfirmed) {
        await this.restoreStock(manager, sale)
      }

      sale.status = dto.status
      await manager.save(SaleTypeOrmEntity, SaleMapper.toTypeOrm(sale))
      return sale
    })
  }

  /**
   * Cancelamento de venda já confirmada: as peças vendidas voltam ao estoque
   * de origem (inventário da revendedora, ou estoque central se a venda foi
   * feita por admin).
   */
  private async restoreStock(
    manager: EntityManager,
    sale: Sale
  ): Promise<void> {
    const products = await InventoryStock.lockProducts(manager, sale.productIds)
    const sold = [...products.values()].filter(
      (product) => product.status === ProductStatus.SOLD
    )
    if (sold.length === 0) return

    const seller = await manager.findOne(UserTypeOrmEntity, {
      where: { id: sale.resellerId }
    })
    const backToCentralStock = seller?.role === Role.ADMIN
    const soldIds = sold.map((product) => product.id)

    await manager.update(
      ProductTypeOrmEntity,
      { id: In(soldIds) },
      {
        status: backToCentralStock
          ? ProductStatus.IN_STOCK
          : ProductStatus.ASSIGNED
      }
    )

    if (!backToCentralStock) {
      await InventoryStock.addToInventory(manager, sale.resellerId, soldIds)
    }
  }
}
