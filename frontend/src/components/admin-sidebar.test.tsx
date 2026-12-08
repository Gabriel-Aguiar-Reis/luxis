import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminSidebar } from '@/components/admin-sidebar'
import { SidebarProvider } from '@/components/ui/sidebar'

let role: 'ADMIN' | 'ASSISTANT' = 'ADMIN'

vi.mock('@/stores/use-auth-store', () => ({
  useAuthStore: (selector?: (state: unknown) => unknown) => {
    const state = { logout: vi.fn(), user: { role } }
    return selector ? selector(state) : state
  }
}))
vi.mock('@/hooks/use-attention', () => ({
  useAttention: () => ({ counts: {}, ctx: { area: 'admin' } })
}))
vi.mock('@/lib/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
  usePathname: () => '/home',
  useRouter: () => ({ push: vi.fn() })
}))
vi.mock('next-intl', () => ({
  useLocale: () => 'pt',
  useTranslations: (namespace: string) => (key: string) =>
    namespace === 'AdminSidebar' && key === 'customers'
      ? 'Clientes'
      : `${namespace}.${key}`
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn() } }))

function renderSidebar() {
  return render(
    <SidebarProvider>
      <AdminSidebar />
    </SidebarProvider>
  )
}

describe('menu do admin: Clientes', () => {
  beforeEach(() => {
    role = 'ADMIN'
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn()
      }))
    })
  })

  it('administração vê Clientes apontando para /home/customers', () => {
    renderSidebar()
    expect(
      screen.getByRole('link', { name: 'Clientes' }).getAttribute('href')
    ).toBe('/home/customers')
  })

  it('só a administração vê Catálogo (logo após Modelos)', () => {
    renderSidebar()
    const links = screen.getAllByRole('link')
    const names = links.map((link) => link.textContent)
    expect(
      screen
        .getByRole('link', { name: 'CatalogPage.title' })
        .getAttribute('href')
    ).toBe('/home/catalog')
    expect(names.indexOf('CatalogPage.title')).toBe(
      names.indexOf('Admin-Models.title') + 1
    )
  })

  it('assistente não vê Catálogo', () => {
    role = 'ASSISTANT'
    renderSidebar()
    expect(screen.queryByRole('link', { name: 'CatalogPage.title' })).toBeNull()
  })

  it('assistente também vê Clientes (mas não Pedidos)', () => {
    role = 'ASSISTANT'
    renderSidebar()
    expect(screen.getByRole('link', { name: 'Clientes' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'AdminOrders.title' })).toBeNull()
  })

  it('administração e suporte veem Qualidade apontando para /home/quality', () => {
    for (const current of ['ADMIN', 'ASSISTANT'] as const) {
      role = current
      const { unmount } = renderSidebar()
      expect(
        screen
          .getByRole('link', { name: 'AdminSidebar.quality' })
          .getAttribute('href')
      ).toBe('/home/quality')
      unmount()
    }
  })

  it('só a administração vê Promoções apontando para /home/promotions', () => {
    renderSidebar()
    expect(
      screen
        .getByRole('link', { name: 'Promotions.title' })
        .getAttribute('href')
    ).toBe('/home/promotions')
  })

  it('assistente não vê Promoções', () => {
    role = 'ASSISTANT'
    renderSidebar()
    expect(screen.queryByRole('link', { name: 'Promotions.title' })).toBeNull()
  })

  it('só a administração vê Campanhas apontando para /home/campaigns', () => {
    renderSidebar()
    expect(
      screen.getByRole('link', { name: 'Campaigns.title' }).getAttribute('href')
    ).toBe('/home/campaigns')
  })

  it('assistente não vê Campanhas', () => {
    role = 'ASSISTANT'
    renderSidebar()
    expect(screen.queryByRole('link', { name: 'Campaigns.title' })).toBeNull()
  })
})
