import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * Peso por peça, combinado e conferência só existem nas rotas de /specs e no
 * DTO de staff da peça (`ProductResponseDto`, rotas de /products, só para
 * ADMIN/ASSISTANT). Percorre o OpenAPI: nenhuma outra resposta alcança esses campos.
 */
type Json = Record<string, unknown>
const spec = JSON.parse(
  readFileSync(join(__dirname, '../../../openapi.json'), 'utf8')
) as {
  paths: Record<string, Record<string, Json>>
  components: { schemas: Record<string, Json> }
}

const FORBIDDEN_KEYS = [
  'measuredWeightG',
  'measuredAvgWeightG',
  'agreedWeightG',
  'agreedPlatingMilesimos',
  'agreedBaseMetal',
  'declaredPlatingMilesimos',
  'declaredBaseMetal',
  'weightTolerancePct',
  'reportRef',
  'weightDeviationPct',
  'avgWeightDeviationPct',
  'avgMeasuredWeightG',
  'itemsConferred',
  'itemsOutOfSpec',
  'outOfSpecOccurrences',
  'evaluation'
]
/** Colunas da conferência na aba Fornecedores da Qualidade (staff, ManageQualityPolicy). */
const QUALITY_SUMMARY_PATH = /^\/quality\/suppliers$/
const QUALITY_SUMMARY_KEYS = [
  'avgWeightDeviationPct',
  'itemsConferred',
  'itemsOutOfSpec'
]
/** Rotas de staff de peça que expõem measuredWeightG (somente ele). */
const STAFF_PRODUCT_PATHS = /^\/products(\/|$)/

const refName = (ref: string) => ref.split('/').pop() as string

function walk(node: unknown, schemas: Set<string>, keys: Set<string>): void {
  if (Array.isArray(node)) {
    for (const n of node) walk(n, schemas, keys)
    return
  }
  if (node === null || typeof node !== 'object') return
  const obj = node as Json
  if (typeof obj.$ref === 'string') {
    const name = refName(obj.$ref)
    if (!schemas.has(name)) {
      schemas.add(name)
      walk(spec.components.schemas[name], schemas, keys)
    }
    return
  }
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'properties' && v && typeof v === 'object') {
      for (const prop of Object.keys(v as Json)) keys.add(prop)
    }
    walk(v, schemas, keys)
  }
}

const reach = (op: Json) => {
  const keys = new Set<string>()
  walk(op.responses, new Set(), keys)
  return keys
}

describe('Vazamento de especificações fora de /specs', () => {
  it('nenhuma resposta fora de /specs (e das rotas de staff de peça) alcança os campos', () => {
    const offenders: string[] = []
    for (const [path, ops] of Object.entries(spec.paths)) {
      if (path.startsWith('/specs')) continue
      for (const [method, op] of Object.entries(ops)) {
        const keys = reach(op as Json)
        const bad = FORBIDDEN_KEYS.filter((k) => keys.has(k))
          .filter(
            (k) => !(STAFF_PRODUCT_PATHS.test(path) && k === 'measuredWeightG')
          )
          .filter(
            (k) =>
              !(
                QUALITY_SUMMARY_PATH.test(path) &&
                QUALITY_SUMMARY_KEYS.includes(k)
              )
          )
        if (bad.length)
          offenders.push(`${method.toUpperCase()} ${path}: ${bad}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('rotas de /products só alcançam measuredWeightG pelo DTO de staff', () => {
    expect(
      (spec.components.schemas.ProductResponseDto as { properties: Json })
        .properties
    ).toHaveProperty('measuredWeightG')
  })

  it('detector funciona: /specs alcança os campos', () => {
    const keys = new Set<string>()
    for (const [path, ops] of Object.entries(spec.paths)) {
      if (!path.startsWith('/specs')) continue
      for (const op of Object.values(ops)) {
        for (const k of reach(op as Json)) keys.add(k)
      }
    }
    for (const k of ['agreedWeightG', 'reportRef', 'measuredWeightG']) {
      expect(keys.has(k)).toBe(true)
    }
  })
})
