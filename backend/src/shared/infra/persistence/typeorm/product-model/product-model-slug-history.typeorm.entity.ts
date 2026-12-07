import { UUID } from 'crypto'
import { Column, Entity, Index, PrimaryColumn } from 'typeorm'

/**
 * Slugs que um modelo já publicado deixou de usar (edição manual do slug).
 * O slug antigo continua resolvendo no catálogo público (favoritos e links
 * guardados) e fica reservado: outro modelo não pode tomá-lo.
 */
@Entity('product_model_slug_history')
@Index('IDX_product_model_slug_history_model', ['productModelId'])
export class ProductModelSlugHistoryTypeOrmEntity {
  @PrimaryColumn('varchar', { name: 'slug', length: 80 })
  slug: string

  @Column('uuid', { name: 'product_model_id' })
  productModelId: UUID

  @Column('timestamp', { name: 'created_at', default: () => 'now()' })
  createdAt: Date
}
