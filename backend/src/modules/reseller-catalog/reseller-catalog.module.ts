import { forwardRef, Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AppModule } from '@/app.module'
import { ManageCatalogLinkUseCase } from '@/modules/reseller-catalog/application/use-cases/manage-catalog-link.use-case'
import { RESELLER_CATALOG_REPOSITORY } from '@/modules/reseller-catalog/domain/reseller-catalog.repository'
import { ResellerCatalogTypeOrmRepository } from '@/modules/reseller-catalog/infra/reseller-catalog.typeorm.repository'
import { ResellerCatalogLinkController } from '@/modules/reseller-catalog/presentation/reseller-catalog-link.controller'
import { AppConfigService } from '@/shared/config/app-config.service'
import { CaslAbilityFactory } from '@/shared/infra/auth/casl/casl-ability.factory'
import { CustomLogger } from '@/shared/infra/logging/logger.service'
import { UserTypeOrmEntity } from '@/shared/infra/persistence/typeorm/user/user.typeorm.entity'
import { UserTypeOrmRepository } from '@/shared/infra/persistence/typeorm/user/user.typeorm.repository'

/** Link de catálogo da revendedora: só as peças que estão com ela. */
@Module({
  imports: [
    TypeOrmModule.forFeature([UserTypeOrmEntity]),
    forwardRef(() => AppModule)
  ],
  controllers: [ResellerCatalogLinkController],
  providers: [
    CustomLogger,
    AppConfigService,
    ManageCatalogLinkUseCase,
    { provide: 'UserRepository', useClass: UserTypeOrmRepository },
    {
      provide: RESELLER_CATALOG_REPOSITORY,
      useClass: ResellerCatalogTypeOrmRepository
    },
    { provide: 'CaslAbilityFactory', useClass: CaslAbilityFactory }
  ],
  exports: [RESELLER_CATALOG_REPOSITORY]
})
export class ResellerCatalogModule {}
