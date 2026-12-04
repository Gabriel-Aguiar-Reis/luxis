import type {
  PublicCatalogCategoryDto,
  PublicCatalogItemDto
} from '@/modules/catalog/application/dtos/public-catalog.dto'
import type {
  CatalogCategoryRow,
  CatalogItemRow
} from '@/modules/catalog/domain/repositories/catalog-query.repository'

/** Único ponto que monta o DTO público: copia campo a campo (lista branca). */
export const toPublicCatalogItem = (
  row: CatalogItemRow
): PublicCatalogItemDto => ({
  slug: row.slug,
  name: row.name,
  description: row.description,
  // string decimal com 2 casas (o driver pode devolver number em alguns ambientes)
  price: Number(row.suggestedPrice).toFixed(2),
  category: { id: row.categoryId, name: row.categoryName },
  images: row.images.map((i) => ({ url: i.url, alt: i.alt })),
  available: true,
  featured: row.featured
})

export const toPublicCategory = (
  row: CatalogCategoryRow
): PublicCatalogCategoryDto => ({ id: row.id, name: row.name })
