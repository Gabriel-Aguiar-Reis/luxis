import { CacheModule } from '@nestjs/cache-manager'
import { Module } from '@nestjs/common'
import { GetCatalogItemUseCase } from '@/modules/catalog/application/use-cases/get-catalog-item.use-case'
import { ListCatalogUseCase } from '@/modules/catalog/application/use-cases/list-catalog.use-case'
import { ListFeaturedCatalogUseCase } from '@/modules/catalog/application/use-cases/list-featured-catalog.use-case'
import { ListPublicCategoriesUseCase } from '@/modules/catalog/application/use-cases/list-public-categories.use-case'
import { CATALOG_QUERY_REPOSITORY } from '@/modules/catalog/domain/repositories/catalog-query.repository'
import { CatalogTypeOrmQueryRepository } from '@/modules/catalog/infrastructure/catalog.typeorm-query.repository'
import { PublicCatalogController } from '@/modules/catalog/presentation/public-catalog.controller'
import { PublicCategoriesController } from '@/modules/catalog/presentation/public-categories.controller'

@Module({
  imports: [
    // Cache em memória, TTL 60 s (ms), no máximo 200 respostas
    CacheModule.register({ ttl: 60_000, max: 200 })
  ],
  controllers: [PublicCatalogController, PublicCategoriesController],
  providers: [
    ListCatalogUseCase,
    ListFeaturedCatalogUseCase,
    GetCatalogItemUseCase,
    ListPublicCategoriesUseCase,
    {
      provide: CATALOG_QUERY_REPOSITORY,
      useClass: CatalogTypeOrmQueryRepository
    }
  ],
  exports: [CATALOG_QUERY_REPOSITORY]
})
export class CatalogModule {}
