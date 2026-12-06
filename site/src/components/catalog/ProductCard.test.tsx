// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { PublicCatalogItemDto } from '@/api/model'
import { ProductCard } from './ProductCard'

afterEach(cleanup)

const item = {
  slug: 'anel',
  name: 'Anel Teste',
  price: 84.9,
  images: []
} as unknown as PublicCatalogItemDto

describe('ProductCard', () => {
  it('no celular mostra só o texto discreto: o botão fica num wrapper hidden sm:block', () => {
    const { container } = render(<ProductCard item={item} />)
    const labels = [...container.querySelectorAll('span')].filter(
      (el) => el.children.length === 0 && el.textContent === 'Detalhes'
    )
    expect(labels).toHaveLength(2)
    const [button, discreet] = labels
    // `hidden` e `inline-flex` no mesmo elemento: o inline-flex ganha e o botão aparece no celular
    expect(button.className).not.toMatch(/\bhidden\b/)
    expect(button.parentElement?.className).toMatch(/\bhidden\b/)
    expect(button.parentElement?.className).toMatch(/\bsm:block\b/)
    expect(discreet.className).toMatch(/\bsm:hidden\b/)
    expect(discreet.className).toMatch(/\bborder-b\b/)
  })
})
