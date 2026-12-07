// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PublicCatalogItemDto } from '@/api/model'
import { CartDrawersProvider } from '@/components/cart/CartDrawers'
import { CartProvider } from '@/components/cart/CartProvider'
import { renderIntl } from '@/components/test-utils'
import { HomeView } from './HomeView'

vi.mock('next/navigation', () => ({ usePathname: () => '/' }))

afterEach(cleanup)

const item = {
  slug: 'anel',
  name: 'Anel Teste',
  price: 84.9,
  category: { name: 'Anéis' },
  images: []
} as unknown as PublicCatalogItemDto

describe('HomeView', () => {
  it('os destaques usam o mesmo cartão do catálogo (coração e botão de adicionar)', () => {
    renderIntl(
      <CartProvider>
        <CartDrawersProvider>
          <HomeView
            items={[item]}
            whatsappUrl={null}
            instagramUrl="https://instagram.com/x"
            signupUrl="/revendedoras"
          />
        </CartDrawersProvider>
      </CartProvider>
    )
    expect(
      screen.getByRole('button', { name: /Favoritar Anel Teste/ })
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: /Adicionar/ })).toBeTruthy()
  })
})
