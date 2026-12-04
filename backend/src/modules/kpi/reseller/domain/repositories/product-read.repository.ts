import { ParamsDto } from '@/shared/common/dtos/params.dto'
import { UUID } from 'crypto'
import { ProductInInventoryDto } from '@/modules/kpi/reseller/application/dtos/product/product-in-inventory.dto'
import { SellingProductDto } from '@/modules/kpi/reseller/application/dtos/product/selling-product.dto'

export abstract class ProductReadRepository {
  abstract topSellingProducts(
    resellerId: UUID,
    qParams: ParamsDto
  ): Promise<SellingProductDto[]>

  abstract productsWithLongestTimeInInventory(
    resellerId: UUID,
    qParams: ParamsDto
  ): Promise<ProductInInventoryDto[]>

  /**
   * Peças que a revendedora ainda tem e que chegaram a ela (romaneio não
   * cancelado nem pendente, ou transferência concluída para ela) há mais de
   * `days` dias. Peça sem registro de chegada não entra.
   */
  abstract staleProductsCount(resellerId: UUID, days: number): Promise<number>
}
