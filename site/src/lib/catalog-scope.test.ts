import { describe, expect, it } from 'vitest'
import { CATALOG_SCOPE_KEY, codeFromPath, scopedHref } from './catalog-scope'

const CODE = 'abcdefgh2345'

describe('codeFromPath', () => {
  it.each([
    `/r/${CODE}`,
    `/r/${CODE}/anel`,
    `/r/${CODE}/carrinho`,
    `/pt-BR/r/${CODE}`
  ])('%s', (path) => {
    expect(codeFromPath(path)).toBe(CODE)
  })

  it.each([
    '/',
    '/catalogo',
    '/r',
    '/r/curto',
    `/r/${CODE}x`,
    '/r/ABCDEFGH2345',
    `/sobre/r/${CODE}`
  ])('%s não tem código', (path) => {
    expect(codeFromPath(path)).toBeNull()
  })
})

describe('scopedHref', () => {
  it.each([
    ['/', `/r/${CODE}`],
    ['/catalogo', `/r/${CODE}`],
    ['/catalogo?campanha=natal', `/r/${CODE}?campanha=natal`],
    ['/catalogo/anel', `/r/${CODE}/anel`],
    ['/carrinho', `/r/${CODE}/carrinho`],
    // o slug `carrinho` seria a rota do carrinho do link
    ['/catalogo/carrinho', '/catalogo/carrinho'],
    ['/sobre', '/sobre'],
    ['/catalogos', '/catalogos'],
    ['https://www.instagram.com/x/', 'https://www.instagram.com/x/']
  ])('%s -> %s', (from, to) => {
    expect(scopedHref(CODE, from)).toBe(to)
  })

  it('sem código não muda nada', () => {
    expect(scopedHref(null, '/catalogo/anel')).toBe('/catalogo/anel')
    expect(scopedHref(null, '/')).toBe('/')
  })

  it('a chave da sessão é versionada', () => {
    expect(CATALOG_SCOPE_KEY).toBe('luxis-catalog-scope:v1')
  })
})
