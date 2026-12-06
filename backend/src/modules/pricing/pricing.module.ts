import { Module } from '@nestjs/common'
import { CatalogModule } from '@/modules/catalog/catalog.module'
import { PromotionModule } from '@/modules/promotion/promotion.module'
import { PricingService } from '@/modules/pricing/application/services/pricing.service'
import { PRICING_SERVICE } from '@/modules/pricing/domain/pricing.types'

@Module({
  imports: [CatalogModule, PromotionModule],
  providers: [{ provide: PRICING_SERVICE, useClass: PricingService }],
  exports: [PRICING_SERVICE]
})
export class PricingModule {}
