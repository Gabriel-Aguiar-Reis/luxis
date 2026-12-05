import { forwardRef, Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AppModule } from '@/app.module'
import { CATALOG_QUERY_REPOSITORY } from '@/modules/catalog/domain/repositories/catalog-query.repository'
import { CatalogTypeOrmQueryRepository } from '@/modules/catalog/infrastructure/catalog.typeorm-query.repository'
import { CustomerAuthModule } from '@/modules/customer-auth/customer-auth.module'
import { CustomerPortfolioService } from '@/modules/customer-portfolio/application/services/customer-portfolio.service'
import { LeadRetentionService } from '@/modules/lead/application/services/lead-retention.service'
import { CreateLeadUseCase } from '@/modules/lead/application/use-cases/create-lead.use-case'
import { GetLeadPageUseCase } from '@/modules/lead/application/use-cases/get-lead-page.use-case'
import { GetMyLeadsUseCase } from '@/modules/lead/application/use-cases/get-my-leads.use-case'
import { MarkLeadWaOpenedUseCase } from '@/modules/lead/application/use-cases/mark-lead-wa-opened.use-case'
import { UpdateLeadStatusUseCase } from '@/modules/lead/application/use-cases/update-lead-status.use-case'
import { LEAD_REPOSITORY } from '@/modules/lead/domain/repositories/lead.repository'
import { LeadController } from '@/modules/lead/presentation/lead.controller'
import { PublicLeadController } from '@/modules/lead/presentation/public-lead.controller'
import { AppConfigService } from '@/shared/config/app-config.service'
import { CaslAbilityFactory } from '@/shared/infra/auth/casl/casl-ability.factory'
import { CustomLogger } from '@/shared/infra/logging/logger.service'
import { CustomerPortfolioTypeOrmEntity } from '@/shared/infra/persistence/typeorm/customer-portfolio/customer-portfolio.typeorm.entity'
import { CustomerPortfolioTypeOrmRepository } from '@/shared/infra/persistence/typeorm/customer-portfolio/customer-portfolio.typeorm.repository'
import { CustomerTypeOrmEntity } from '@/shared/infra/persistence/typeorm/customer/customer.typeorm.entity'
import { CustomerTypeOrmRepository } from '@/shared/infra/persistence/typeorm/customer/customer.typeorm.repository'
import { LeadTypeOrmRepository } from '@/shared/infra/persistence/typeorm/lead/lead.typeorm.repository'
import { SiteSettingsTypeOrmEntity } from '@/shared/infra/persistence/typeorm/site-settings/site-settings.typeorm.entity'
import { SiteSettingsTypeOrmRepository } from '@/shared/infra/persistence/typeorm/site-settings/site-settings.typeorm.repository'

/**
 * Leads: pedido de contato da cliente do site, roteado para a revendedora
 * mais próxima com a peça (ou para a administração). Rotas públicas (cliente
 * Cognito) em `public/v1/leads`; rotas internas em `leads`.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      CustomerTypeOrmEntity,
      CustomerPortfolioTypeOrmEntity,
      SiteSettingsTypeOrmEntity
    ]),
    // guards de cliente (Cognito) e Origin
    CustomerAuthModule,
    forwardRef(() => AppModule)
  ],
  controllers: [PublicLeadController, LeadController],
  providers: [
    CustomLogger,
    AppConfigService,
    CreateLeadUseCase,
    MarkLeadWaOpenedUseCase,
    GetMyLeadsUseCase,
    GetLeadPageUseCase,
    UpdateLeadStatusUseCase,
    LeadRetentionService,
    { provide: LEAD_REPOSITORY, useClass: LeadTypeOrmRepository },
    { provide: 'CustomerRepository', useClass: CustomerTypeOrmRepository },
    {
      provide: 'CustomerPortfolioRepository',
      useClass: CustomerPortfolioTypeOrmRepository
    },
    { provide: 'CustomerPortfolioService', useClass: CustomerPortfolioService },
    {
      provide: 'SiteSettingsRepository',
      useClass: SiteSettingsTypeOrmRepository
    },
    // visibilidade do catálogo: a mesma implementação do catálogo público
    {
      provide: CATALOG_QUERY_REPOSITORY,
      useClass: CatalogTypeOrmQueryRepository
    },
    { provide: 'CaslAbilityFactory', useClass: CaslAbilityFactory }
  ]
})
export class LeadModule {}
