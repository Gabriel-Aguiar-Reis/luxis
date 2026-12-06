import { ConflictException, Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, QueryFailedError, Repository } from 'typeorm'
import { ProductModel } from '@/modules/product-model/domain/entities/product-model.entity'
import { ProductModelRepository } from '@/modules/product-model/domain/repositories/product-model.repository'
import { ProductModelTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product-model/product-model.typeorm.entity'
import { ProductModelMapper } from '@/shared/infra/persistence/typeorm/product-model/mappers/product-model.mapper'
import { ProductModelImageTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product-model/product-model-image.typeorm.entity'
import { generateUniqueSlug } from '@/modules/product-model/domain/services/generate-unique-slug'
import { modelIdentityKey } from '@/modules/product-model/domain/model-identity-key'
import { UUID } from 'crypto'

const IDENTITY_INDEX = 'UQ_product_models_identity_category'
const DUPLICATE_NAME_MESSAGE =
  'Já existe um modelo com este nome nesta categoria.'

function isIdentityConflict(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) return false
  const driver = error.driverError as { code?: string; constraint?: string }
  return driver?.code === '23505' && driver?.constraint === IDENTITY_INDEX
}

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

  async findByIdentity(
    name: string,
    categoryId: UUID
  ): Promise<ProductModel | null> {
    const entity = await this.repository.findOne({
      where: { identityKey: modelIdentityKey(name), categoryId },
      ...WITH_IMAGES
    })
    return entity ? ProductModelMapper.toDomain(entity) : null
  }

  async findOrCreate(model: ProductModel): Promise<ProductModel> {
    const name = model.name.getValue()
    // A colisão pode vir do índice (nome+categoria: outra chamada ganhou) ou do slug
    // (outro modelo pegou o mesmo slug entre a consulta e o insert): relê e tenta de novo.
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await this.findByIdentity(name, model.categoryId)
      if (existing) return existing
      model.slug = await generateUniqueSlug(name, this)
      const entity = ProductModelMapper.toTypeOrm(model)
      const inserted = await this.repository
        .createQueryBuilder()
        .insert()
        .into(ProductModelTypeOrmEntity)
        .values(entity)
        .orIgnore()
        .execute()
      if (inserted.identifiers.length > 0 || inserted.raw?.length > 0) {
        return (await this.findById(model.id)) as ProductModel
      }
    }
    throw new ConflictException(DUPLICATE_NAME_MESSAGE)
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
    try {
      await this.saveWithGallery(model, entity)
    } catch (error) {
      if (isIdentityConflict(error))
        throw new ConflictException(DUPLICATE_NAME_MESSAGE)
      throw error
    }
    return (await this.findById(model.id)) as ProductModel
  }

  private async saveWithGallery(
    model: ProductModel,
    entity: ProductModelTypeOrmEntity
  ): Promise<void> {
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
  }

  async delete(id: UUID): Promise<void> {
    await this.repository.delete(id)
  }
}
