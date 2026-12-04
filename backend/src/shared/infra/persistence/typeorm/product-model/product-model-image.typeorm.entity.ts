import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique
} from 'typeorm'
import { UUID } from 'crypto'
import { ProductModelTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product-model/product-model.typeorm.entity'

/** Galeria do modelo: `position` 0 é a foto principal (espelhada em photo_url). */
@Entity('product_model_images')
@Unique('UQ_product_model_images_model_position', [
  'productModelId',
  'position'
])
export class ProductModelImageTypeOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: UUID

  @Column('uuid', { name: 'product_model_id' })
  productModelId: UUID

  @ManyToOne(
    () => ProductModelTypeOrmEntity,
    (model) => model.images,
    {
      onDelete: 'CASCADE'
    }
  )
  @JoinColumn({
    name: 'product_model_id',
    foreignKeyConstraintName: 'FK_product_model_images_model'
  })
  productModel: ProductModelTypeOrmEntity

  @Column('varchar', { name: 'url' })
  url: string

  @Column('varchar', { name: 'alt', length: 200, nullable: true })
  alt: string | null

  @Column('int', { name: 'position' })
  position: number
}
