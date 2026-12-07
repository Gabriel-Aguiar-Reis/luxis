import { ApiProperty } from '@nestjs/swagger'
import { FavoritesSummaryDto } from '@/modules/favorite/application/dtos/favorite.dto'
import { ProductModel } from '@/modules/product-model/domain/entities/product-model.entity'

/** Item da listagem do admin: o modelo mais o indicador de favoritos (só admin). */
export class ProductModelListItemDto extends ProductModel {
  @ApiProperty({
    type: FavoritesSummaryDto,
    required: false,
    description: 'Só para administradores; ausente para os demais perfis'
  })
  favorites?: FavoritesSummaryDto
}
