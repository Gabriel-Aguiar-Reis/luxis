import { Inject, Injectable } from '@nestjs/common'
import type { PublicCatalogItemDto } from '@/modules/catalog/application/dtos/public-catalog.dto'
import { toPublicCatalogItem } from '@/modules/catalog/application/mappers/public-catalog.mapper'
import {
  CATALOG_QUERY_REPOSITORY,
  type CatalogQueryRepository
} from '@/modules/catalog/domain/repositories/catalog-query.repository'

@Injectable()
export class ListFeaturedCatalogUseCase {
  constructor(
    @Inject(CATALOG_QUERY_REPOSITORY)
    private readonly repository: CatalogQueryRepository
  ) {}

  async execute(query: { limit: number }): Promise<PublicCatalogItemDto[]> {
    const rows = await this.repository.featured(query.limit)
    return rows.map(toPublicCatalogItem)
  }
}
