import { ProductResponseDto } from '@/modules/product/application/dtos/product-response.dto'
import { Product } from '@/modules/product/domain/entities/product.entity'

export class ProductResponseMapper {
  /** `includeAdminFields` expõe o peso próprio da peça (nunca para revendedora). */
  static toDto(
    product: Product,
    includeAdminFields = false
  ): ProductResponseDto {
    return {
      id: product.id,
      serialNumber: product.serialNumber.getValue(),
      modelId: product.modelId,
      batchId: product.batchId,
      unitCost: product.unitCost.getValue(),
      salePrice: product.salePrice.getValue(),
      status: product.status,
      ...(includeAdminFields
        ? { measuredWeightG: product.measuredWeightG ?? null }
        : {})
    }
  }

  static toDtoList(
    products: Product[],
    includeAdminFields = false
  ): ProductResponseDto[] {
    return products.map((product) =>
      ProductResponseMapper.toDto(product, includeAdminFields)
    )
  }
}
