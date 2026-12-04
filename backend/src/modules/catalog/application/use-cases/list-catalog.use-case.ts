import { Inject, Injectable } from '@nestjs/common'
import type { CatalogQueryDto } from '@/modules/catalog/application/dtos/catalog-query.dto'
import type { PublicCatalogPageDto } from '@/modules/catalog/application/dtos/public-catalog.dto'
import { toPublicCatalogItem } from '@/modules/catalog/application/mappers/public-catalog.mapper'
import {
  CATALOG_QUERY_REPOSITORY,
  type CatalogQueryRepository
} from '@/modules/catalog/domain/repositories/catalog-query.repository'

@Injectable()
export class ListCatalogUseCase {
  constructor(
    @Inject(CATALOG_QUERY_REPOSITORY)
    private readonly repository: CatalogQueryRepository
  ) {}

  async execute(
    query: Pick<CatalogQueryDto, 'page' | 'limit'> &
      Partial<Pick<CatalogQueryDto, 'category' | 'q'>>
  ): Promise<PublicCatalogPageDto> {
    const { items, total } = await this.repository.list({
      categoryId: query.category,
      q: query.q?.trim() || undefined,
      page: query.page,
      limit: query.limit
    })
    return {
      items: items.map(toPublicCatalogItem),
      total,
      page: query.page,
      limit: query.limit
    }
  }
}
