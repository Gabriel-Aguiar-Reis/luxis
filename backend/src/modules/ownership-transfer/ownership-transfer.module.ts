import { GetOwnershipTransferPageUseCase } from '@/modules/ownership-transfer/application/use-cases/get-ownership-transfer-page.use-case'
import { CreateOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/create-ownership-transfer.use-case'
import { DeleteOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/delete-ownership-transfer.use-case'
import { GetAllOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/get-all-ownership-transfer.use-case'
import { GetOneOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/get-one-ownership-transfer.use-case'
import { DecideOwnershipTransferItemsUseCase } from '@/modules/ownership-transfer/application/use-cases/decide-ownership-transfer-items.use-case'
import { OwnershipTransferController } from '@/modules/ownership-transfer/presentation/ownership-transfer.controller'
import { CaslAbilityFactory } from '@/shared/infra/auth/casl/casl-ability.factory'
import { TransferItemTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/transfer-item.typeorm.entity'
import { OwnershipTransferTypeOrmEntity } from '@/shared/infra/persistence/typeorm/ownership-transfer/ownership-transfer.typeorm.entity'
import { OwnershipTransferTypeOrmRepository } from '@/shared/infra/persistence/typeorm/ownership-transfer/ownership-transfer.typeorm.repository'
import { Module, forwardRef } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AppModule } from '@/app.module'
import { UpdateStatusOwnershipTransferUseCase } from '@/modules/ownership-transfer/application/use-cases/update-status-ownership-transfer.use-case'
import { ProductTypeOrmRepository } from '@/shared/infra/persistence/typeorm/product/product.typeorm.repository'
import { ProductModelTypeOrmRepository } from '@/shared/infra/persistence/typeorm/product-model/product-model.typeorm.repository'
import { ProductModelTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product-model/product-model.typeorm.entity'
import { UserTypeOrmRepository } from '@/shared/infra/persistence/typeorm/user/user.typeorm.repository'
import { EventDispatcher } from '@/shared/events/event-dispatcher'
import { ProductTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product/product.typeorm.entity'
import { UserTypeOrmEntity } from '@/shared/infra/persistence/typeorm/user/user.typeorm.entity'
import { AppConfigService } from '@/shared/config/app-config.service'
import { CustomLogger } from '@/shared/infra/logging/logger.service'
import { OwnershipTransferDispatchedHandler } from '@/modules/inventory/application/handlers/ownership-transfer-dispatched.handler'
import { InventoryService } from '@/modules/inventory/application/services/inventory.service'
import { InventoryTypeOrmRepository } from '@/shared/infra/persistence/typeorm/inventory/inventory.typeorm.repository'
import { InventoryTypeOrmEntity } from '@/shared/infra/persistence/typeorm/inventory/inventory.typeorm.entity'

@Module({
  imports: [
    TypeOrmModule.forFeature([
      OwnershipTransferTypeOrmEntity,
      TransferItemTypeOrmEntity,
      ProductTypeOrmEntity,
      ProductModelTypeOrmEntity,
      UserTypeOrmEntity,
      InventoryTypeOrmEntity
    ]),
    forwardRef(() => AppModule)
  ],
  controllers: [OwnershipTransferController],
  providers: [
    CustomLogger,
    AppConfigService,
    EventDispatcher,
    OwnershipTransferDispatchedHandler,
    { provide: 'InventoryService', useClass: InventoryService },
    { provide: 'InventoryRepository', useClass: InventoryTypeOrmRepository },
    CreateOwnershipTransferUseCase,
    GetAllOwnershipTransferUseCase,
    GetOwnershipTransferPageUseCase,
    GetOneOwnershipTransferUseCase,
    DecideOwnershipTransferItemsUseCase,
    UpdateStatusOwnershipTransferUseCase,
    DeleteOwnershipTransferUseCase,
    {
      provide: 'DataSource',
      useFactory: (connection: DataSource) => connection,
      inject: [DataSource]
    },
    {
      provide: 'OwnershipTransferRepository',
      useClass: OwnershipTransferTypeOrmRepository
    },
    {
      provide: 'CaslAbilityFactory',
      useClass: CaslAbilityFactory
    },
    { provide: 'ProductRepository', useClass: ProductTypeOrmRepository },
    {
      provide: 'ProductModelRepository',
      useClass: ProductModelTypeOrmRepository
    },
    { provide: 'UserRepository', useClass: UserTypeOrmRepository }
  ]
})
export class OwnershipTransferModule {}
