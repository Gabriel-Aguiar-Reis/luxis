import { Module } from '@nestjs/common'
import { PROMOTION_REPOSITORY } from '@/modules/promotion/domain/repositories/promotion.repository'
import { PromotionTypeOrmRepository } from '@/modules/promotion/infra/promotion.typeorm.repository'

/** Promoções por peça. Rotas entram nas próximas tarefas. */
@Module({
  providers: [
    { provide: PROMOTION_REPOSITORY, useClass: PromotionTypeOrmRepository }
  ],
  exports: [PROMOTION_REPOSITORY]
})
export class PromotionModule {}
