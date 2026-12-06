import type { UUID } from 'crypto'

/** Linha de leitura do catálogo: já só com os campos que podem ficar públicos. */
export interface CatalogItemRow {
  slug: string
  name: string
  description: string | null
  suggestedPrice: string
  categoryId: string
  categoryName: string
  featured: boolean
  images: { url: string; alt: string | null }[]
}

export interface ModelPriceRow {
  modelId: UUID
  categoryId: UUID
  suggestedPrice: string
}

export interface CatalogCategoryRow {
  id: string
  name: string
}

export interface CatalogListFilter {
  categoryId?: string
  q?: string
  page: number
  limit: number
}

/** Porta de leitura (somente consulta) do catálogo público. */
export interface CatalogQueryRepository {
  list(
    filter: CatalogListFilter
  ): Promise<{ items: CatalogItemRow[]; total: number }>
  featured(limit: number): Promise<CatalogItemRow[]>
  findBySlug(slug: string): Promise<CatalogItemRow | null>
  listCategories(): Promise<CatalogCategoryRow[]>
  /** Preço dos modelos hoje visíveis no site (mesma regra de visibilidade do catálogo). */
  findVisibleByModelIds(ids: UUID[]): Promise<ModelPriceRow[]>
  /** Preço dos modelos pelos ids, sem olhar visibilidade (ex.: arquivados). */
  findPricesByModelIds(ids: UUID[]): Promise<ModelPriceRow[]>
}

export const CATALOG_QUERY_REPOSITORY = 'CatalogQueryRepository'
