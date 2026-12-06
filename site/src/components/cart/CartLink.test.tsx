// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { renderIntl } from '../test-utils'
import { CartLink } from './CartLink'
import { CartProvider } from './CartProvider'

beforeEach(() => window.localStorage.clear())
afterEach(cleanup)

const renderLink = () =>
  renderIntl(
    <CartProvider>
      <CartLink />
    </CartProvider>
  )

describe('CartLink', () => {
  it('mostra a contagem e some o número quando vazio', async () => {
    const { unmount } = renderLink()
    const empty = screen.getByRole('link', { name: 'Carrinho' })
    expect(empty.getAttribute('href')).toBe('/carrinho')
    expect(empty.textContent).not.toMatch(/\d/)
    unmount()

    window.localStorage.setItem(
      'luxis-cart:v1',
      JSON.stringify([
        { slug: 'a', quantity: 2 },
        { slug: 'b', quantity: 1 }
      ])
    )
    renderLink()
    const link = await screen.findByRole('link', { name: 'Carrinho, 3 peças' })
    expect(link.textContent).toContain('3')
  })

  it('sincroniza com outra aba pelo evento storage', async () => {
    renderLink()
    window.localStorage.setItem(
      'luxis-cart:v1',
      JSON.stringify([{ slug: 'a', quantity: 1 }])
    )
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: 'luxis-cart:v1',
        newValue: JSON.stringify([{ slug: 'a', quantity: 1 }])
      })
    )
    expect(
      await screen.findByRole('link', { name: 'Carrinho, 1 peça' })
    ).toBeTruthy()
  })
})
