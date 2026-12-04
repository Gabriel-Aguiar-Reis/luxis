import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, Repository } from 'typeorm'
import { ProductModel } from '@/modules/product-model/domain/entities/product-model.entity'
import { ProductModelRepository } from '@/modules/product-model/domain/repositories/product-model.repository'
import { ProductModelTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product-model/product-model.typeorm.entity'
import { ProductModelMapper } from '@/shared/infra/persistence/typeorm/product-model/mappers/product-model.mapper'
import { ProductModelImageTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product-model/product-model-image.typeorm.entity'
import { generateUniqueSlug } from '@/modules/product-model/domain/services/generate-unique-slug'
import { UUID } from 'crypto'

// Galeria sempre vem junto, na ordem de exibição.
const WITH_IMAGES = {
  relations: { images: true },
  order: { images: { position: 'ASC' as const } }
}

@Injectable()
export class ProductModelTypeOrmRepository implements ProductModelRepository {
  constructor(
    @InjectRepository(ProductModelTypeOrmEntity)
    private readonly repository: Repository<ProductModelTypeOrmEntity>
  ) {}

  async findAll(): Promise<ProductModel[]> {
    const entities = await this.repository.find(WITH_IMAGES)
    return entities.map(ProductModelMapper.toDomain)
  }

  async findById(id: UUID): Promise<ProductModel | null> {
    const entity = await this.repository.findOne({
      where: { id },
      ...WITH_IMAGES
    })
    if (!entity) return null
    return ProductModelMapper.toDomain(entity)
  }

  async findManyByIds(ids: UUID[]): Promise<ProductModel[]> {
    const entities = await this.repository.find({
      where: { id: In(ids) },
      ...WITH_IMAGES
    })
    return entities.map(ProductModelMapper.toDomain)
  }

  async existsBySlug(slug: string, ignoreId?: UUID): Promise<boolean> {
    const qb = this.repository
      .createQueryBuilder('m')
      .where('m.slug = :slug', { slug })
    if (ignoreId) qb.andWhere('m.id <> :ignoreId', { ignoreId })
    return (await qb.getCount()) > 0
  }

  async create(model: ProductModel): Promise<ProductModel> {
    // Rede de segurança: criadores que não informam slug (ex.: lote) ganham um.
    if (!model.slug) {
      model.slug = await generateUniqueSlug(model.name.getValue(), this)
    }
    return this.persist(model)
  }

  async update(model: ProductModel): Promise<ProductModel> {
    return this.persist(model)
  }

  /** Grava o modelo e substitui a galeria na mesma transação. */
  private async persist(model: ProductModel): Promise<ProductModel> {
    const entity = ProductModelMapper.toTypeOrm(model)
    await this.repository.manager.transaction(async (manager) => {
      await manager.save(entity)
      const images = manager.getRepository(ProductModelImageTypeOrmEntity)
      // Apaga antes de inserir para respeitar o único (modelo, posição).
      await images.delete({ productModelId: model.id })
      if (model.images.length > 0) {
        await images.insert(
          model.images.map((i) => ({
            productModelId: model.id,
            url: i.url,
            alt: i.alt,
            position: i.position
          }))
        )
      }
    })
    return (await this.findById(model.id)) as ProductModel
  }

  async delete(id: UUID): Promise<void> {
    await this.repository.delete(id)
  }
}
