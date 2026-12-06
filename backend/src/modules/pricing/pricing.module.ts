import { Module } from '@nestjs/common'
import { CatalogModule } from '@/modules/catalog/catalog.module'
import { PricingService } from '@/modules/pricing/application/services/pricing.service'
import { PRICING_SERVICE } from '@/modules/pricing/domain/pricing.types'

@Module({
  imports: [CatalogModule],
  providers: [{ provide: PRICING_SERVICE, useClass: PricingService }],
  exports: [PRICING_SERVICE]
})
export class PricingModule {}
