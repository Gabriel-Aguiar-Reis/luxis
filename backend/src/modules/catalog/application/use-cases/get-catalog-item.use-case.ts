import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import type { PublicCatalogItemDto } from '@/modules/catalog/application/dtos/public-catalog.dto'
import { toPublicCatalogItem } from '@/modules/catalog/application/mappers/public-catalog.mapper'
import {
  CATALOG_QUERY_REPOSITORY,
  type CatalogQueryRepository
} from '@/modules/catalog/domain/repositories/catalog-query.repository'

@Injectable()
export class GetCatalogItemUseCase {
  constructor(
    @Inject(CATALOG_QUERY_REPOSITORY)
    private readonly repository: CatalogQueryRepository
  ) {}

  /** 404 igual para inexistente, não publicado ou indisponível (não revela qual). */
  async execute(slug: string): Promise<PublicCatalogItemDto> {
    const row = await this.repository.findBySlug(slug)
    if (!row) throw new NotFoundException('Product not found')
    return toPublicCatalogItem(row)
  }
}
