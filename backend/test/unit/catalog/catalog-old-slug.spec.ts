import 'reflect-metadata'
import { randomUUID } from 'crypto'
import type { DataSource } from 'typeorm'
import { GetCatalogItemUseCase } from '@/modules/catalog/application/use-cases/get-catalog-item.use-case'
import { CatalogTypeOrmQueryRepository } from '@/modules/catalog/infrastructure/catalog.typeorm-query.repository'
import { ProductModelMergeTypeOrmEntity } from '@/shared/infra/persistence/typeorm/product-model/product-model-merge.typeorm.entity'
import { addCategory, addModel, makeCatalogDataSource } from './catalog-db'

describe('catálogo público: slug antigo de modelo unido', () => {
  let ds: DataSource
  let getOne: GetCatalogItemUseCase
  let cat: string

  const merged = (oldSlug: string, keptId: string) =>
    ds.getRepository(ProductModelMergeTypeOrmEntity).insert({
      oldId: randomUUID(),
      oldSlug,
      keptId,
      overflowImageUrls: []
    } as never)

  beforeEach(async () => {
    ds = await makeCatalogDataSource()
    getOne = new GetCatalogItemUseCase(new CatalogTypeOrmQueryRepository(ds))
    cat = await addCategory(ds, 'Anéis')
  })
  afterEach(async () => {
    await ds.destroy()
  })

  it('slug antigo leva ao modelo que sobrou, com o slug canônico no corpo', async () => {
    const kept = await addModel(ds, { categoryId: cat, slug: 'anel' })
    await merged('anel-2', kept)
    const item = await getOne.execute('anel-2')
    expect(item.slug).toBe('anel')
  })

  it('o slug vigente continua funcionando', async () => {
    await addModel(ds, { categoryId: cat, slug: 'anel' })
    expect((await getOne.execute('anel')).slug).toBe('anel')
  })

  it('slug antigo cujo sobrevivente não está visível dá 404', async () => {
    const kept = await addModel(ds, {
      categoryId: cat,
      slug: 'anel',
      publishedAt: null
    })
    await merged('anel-2', kept)
    await expect(getOne.execute('anel-2')).rejects.toMatchObject({
      status: 404
    })
  })

  it('slug desconhecido dá 404', async () => {
    await expect(getOne.execute('nada')).rejects.toMatchObject({ status: 404 })
  })

  it('slug vivo tem prioridade sobre um slug antigo igual', async () => {
    const kept = await addModel(ds, { categoryId: cat, slug: 'anel' })
    await addModel(ds, { categoryId: cat, slug: 'colar' })
    await merged('colar', kept)
    expect((await getOne.execute('colar')).slug).toBe('colar')
  })
})
