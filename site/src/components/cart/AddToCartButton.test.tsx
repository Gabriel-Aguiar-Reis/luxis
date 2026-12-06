// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { renderIntl } from '../test-utils'
import { AddToCartButton } from './AddToCartButton'
import { CartProvider } from './CartProvider'

beforeEach(() => window.localStorage.clear())
afterEach(cleanup)

const renderButton = (slug = 'colar-estrela') =>
  renderIntl(
    <CartProvider>
      <AddToCartButton slug={slug} />
    </CartProvider>
  )

describe('AddToCartButton', () => {
  it('adiciona e mostra "No carrinho" e o link Ver carrinho', () => {
    renderButton()
    fireEvent.click(
      screen.getByRole('button', { name: 'Adicionar ao carrinho' })
    )

    expect(screen.getByText('No carrinho')).toBeTruthy()
    const link = screen.getByRole('link', { name: 'Ver carrinho' })
    expect(link.getAttribute('href')).toBe('/carrinho')
    expect(
      JSON.parse(window.localStorage.getItem('luxis-cart:v1') as string)
    ).toEqual([{ slug: 'colar-estrela', quantity: 1 }])
  })

  it('peça já no carrinho aparece como "No carrinho" ao montar', async () => {
    window.localStorage.setItem(
      'luxis-cart:v1',
      JSON.stringify([{ slug: 'colar-estrela', quantity: 2 }])
    )
    renderButton()
    expect(await screen.findByText('No carrinho')).toBeTruthy()
  })

  it('carrinho cheio recusa o 21º item distinto e avisa', () => {
    window.localStorage.setItem(
      'luxis-cart:v1',
      JSON.stringify(
        Array.from({ length: 20 }, (_, i) => ({ slug: `p-${i}`, quantity: 1 }))
      )
    )
    renderButton('nova-peca')
    fireEvent.click(
      screen.getByRole('button', { name: 'Adicionar ao carrinho' })
    )
    expect(screen.getByRole('alert').textContent).toContain('cheio')
    expect(screen.queryByText('No carrinho')).toBeNull()
  })
})
