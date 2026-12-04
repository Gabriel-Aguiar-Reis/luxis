// Parametros da URL do catalogo: entrada publica, sempre normalizada antes de
// ir ao backend ou virar link.
export const CATALOG_PAGE_SIZE = 12
export const MAX_QUERY_LENGTH = 80
const MAX_PAGE = 10_000

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type RawSearchParams = Record<string, string | string[] | undefined>

export type CatalogParams = {
  page: number
  q: string
  category: string | undefined
}

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value

export function normalizeCatalogParams(raw: RawSearchParams): CatalogParams {
  const pageText = first(raw.page) ?? ''
  const page = /^\d{1,5}$/.test(pageText) ? Number(pageText) : 1

  const q = Array.from(
    (first(raw.q) ?? '')
      .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  )
    .slice(0, MAX_QUERY_LENGTH)
    .join('')
    .trim()

  const categoryText = first(raw.category)?.trim()
  const category =
    categoryText && UUID_RE.test(categoryText) ? categoryText : undefined

  return { page: page >= 1 && page <= MAX_PAGE ? page : 1, q, category }
}

// Link interno do catalogo; omite o que for padrao.
export function catalogHref(params: Partial<CatalogParams>): string {
  const search = new URLSearchParams()
  if (params.category) search.set('category', params.category)
  if (params.q) search.set('q', params.q)
  if (params.page && params.page > 1) search.set('page', String(params.page))
  const query = search.toString()
  return query ? `/catalogo?${query}` : '/catalogo'
}

export const totalPages = (total: number, limit = CATALOG_PAGE_SIZE) =>
  Math.max(1, Math.ceil(total / limit))
