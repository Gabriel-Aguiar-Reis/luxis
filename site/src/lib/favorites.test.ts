import { describe, expect, it } from 'vitest'
import {
  FAVORITES_MAX,
  parseFavorites,
  removeSlug,
  toggleSlug
} from './favorites'

describe('favorites (lógica pura)', () => {
  it('parse tolerante: JSON inválido, tipo errado e itens ruins viram lista limpa', () => {
    expect(parseFavorites(null)).toEqual([])
    expect(parseFavorites('{nao-json')).toEqual([])
    expect(parseFavorites('{"a":1}')).toEqual([])
    expect(parseFavorites('["a", 3, "", "b", "a"]')).toEqual(['a', 'b'])
  })

  it('parse corta em 100', () => {
    const many = Array.from({ length: 150 }, (_, i) => `p${i}`)
    expect(parseFavorites(JSON.stringify(many))).toHaveLength(FAVORITES_MAX)
  })

  it('toggle adiciona na frente e remove se já existe', () => {
    expect(toggleSlug(['a'], 'b')).toEqual(['b', 'a'])
    expect(toggleSlug(['b', 'a'], 'b')).toEqual(['a'])
  })

  it('toggle respeita o máximo de 100 descartando o mais antigo', () => {
    const full = Array.from({ length: FAVORITES_MAX }, (_, i) => `p${i}`)
    const next = toggleSlug(full, 'novo')
    expect(next).toHaveLength(FAVORITES_MAX)
    expect(next[0]).toBe('novo')
    expect(next).not.toContain(`p${FAVORITES_MAX - 1}`)
  })

  it('removeSlug é idempotente', () => {
    expect(removeSlug(['a', 'b'], 'a')).toEqual(['b'])
    expect(removeSlug(['b'], 'a')).toEqual(['b'])
  })
})
