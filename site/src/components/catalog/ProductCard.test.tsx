// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { PublicCatalogItemDto } from '@/api/model'
import { CartDrawersProvider } from '../cart/CartDrawers'
import { CartProvider } from '../cart/CartProvider'
import { renderIntl } from '../test-utils'
import { ProductCard } from './ProductCard'

import { vi } from 'vitest'

vi.mock('next/navigation', () => ({ usePathname: () => '/catalogo' }))

afterEach(cleanup)

const item = {
  slug: 'anel',
  name: 'Anel Teste',
  price: 84.9,
  images: []
} as unknown as PublicCatalogItemDto

const renderCard = () =>
  renderIntl(
    <CartProvider>
      <CartDrawersProvider>
        <ul>
          <ProductCard item={item} />
        </ul>
      </CartDrawersProvider>
    </CartProvider>
  )

describe('ProductCard', () => {
  it('tem link Detalhes e botão Adicionar, e o botão não fica dentro de um <a>', () => {
    renderCard()
    const details = screen.getByRole('link', { name: 'Detalhes de Anel Teste' })
    expect(details.getAttribute('href')).toBe('/catalogo/anel')
    const add = screen.getByRole('button', {
      name: 'Adicionar Anel Teste ao carrinho'
    })
    expect(add.closest('a')).toBeNull()
    expect(add.className).toMatch(/min-h-11/)
  })

  it('Adicionar abre a gaveta com a peça e a quantidade 1', () => {
    renderCard()
    fireEvent.click(
      screen.getByRole('button', { name: 'Adicionar Anel Teste ao carrinho' })
    )
    const dialog = document.querySelector('dialog') as HTMLDialogElement
    expect(dialog.open).toBe(true)
    expect(dialog.textContent).toContain('Anel Teste')
    expect(dialog.textContent).toMatch(/84,90/)
  })
})
