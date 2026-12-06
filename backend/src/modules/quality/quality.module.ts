import { forwardRef, Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AppModule } from '@/app.module'
import { CancelQualityOccurrenceUseCase } from '@/modules/quality/application/use-cases/cancel-quality-occurrence.use-case'
import { ListQualityOccurrencesUseCase } from '@/modules/quality/application/use-cases/list-quality-occurrences.use-case'
import { OpenQualityOccurrenceUseCase } from '@/modules/quality/application/use-cases/open-quality-occurrence.use-case'
import { QualityOccurrenceController } from '@/modules/quality/presentation/quality-occurrence.controller'
import { AppConfigService } from '@/shared/config/app-config.service'
import { CaslAbilityFactory } from '@/shared/infra/auth/casl/casl-ability.factory'
import { CustomLogger } from '@/shared/infra/logging/logger.service'
import { QualityOccurrenceTypeOrmEntity } from '@/shared/infra/persistence/typeorm/quality/quality-occurrence.typeorm.entity'
import { QualityOccurrenceTypeOrmRepository } from '@/shared/infra/persistence/typeorm/quality/quality-occurrence.typeorm.repository'

@Module({
  imports: [
    TypeOrmModule.forFeature([QualityOccurrenceTypeOrmEntity]),
    forwardRef(() => AppModule)
  ],
  controllers: [QualityOccurrenceController],
  providers: [
    CustomLogger,
    AppConfigService,
    OpenQualityOccurrenceUseCase,
    CancelQualityOccurrenceUseCase,
    ListQualityOccurrencesUseCase,
    {
      provide: 'QualityOccurrenceRepository',
      useClass: QualityOccurrenceTypeOrmRepository
    },
    { provide: 'CaslAbilityFactory', useClass: CaslAbilityFactory }
  ]
})
export class QualityModule {}
