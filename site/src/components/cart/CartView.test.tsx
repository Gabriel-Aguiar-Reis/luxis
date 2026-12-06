// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderIntl } from '../test-utils'
import { CartProvider } from './CartProvider'
import { CartView } from './CartView'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() })
}))

const item = (slug: string, name: string, price: string) => ({
  slug,
  name,
  price,
  available: true,
  category: { slug: 'c', name: 'Colares' },
  images: [{ url: 'https://exemplo.com/f.webp', alt: '' }]
})
const CATALOG: Record<string, unknown> = {
  'colar-estrela': item('colar-estrela', 'Colar Estrela', '89.90'),
  'anel-lua': item('anel-lua', 'Anel Lua', '50.00')
}

const fetchMock = vi.fn()
const reply = (status: number, body: unknown = null) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body
})

beforeEach(() => {
  window.localStorage.clear()
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (url: string) => {
    const slug = decodeURIComponent(String(url).split('/').pop() as string)
    return slug in CATALOG ? reply(200, CATALOG[slug]) : reply(404)
  })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const seed = (items: { slug: string; quantity: number }[]) =>
  window.localStorage.setItem('luxis-cart:v1', JSON.stringify(items))
const stored = () =>
  JSON.parse(window.localStorage.getItem('luxis-cart:v1') as string)
const renderView = () =>
  renderIntl(
    <CartProvider>
      <CartView />
    </CartProvider>
  )

describe('CartView', () => {
  it('lista itens, altera quantidade e remove', async () => {
    seed([
      { slug: 'colar-estrela', quantity: 1 },
      { slug: 'anel-lua', quantity: 2 }
    ])
    renderView()
    expect(await screen.findByText('Colar Estrela')).toBeTruthy()
    expect(screen.getByText('Anel Lua')).toBeTruthy()
    expect(screen.getByText(/R\$\s*89,90/)).toBeTruthy()
    expect(fetchMock.mock.calls[0][0]).toBe(
      '/api/backend/public/v1/catalog/colar-estrela'
    )

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Aumentar quantidade de Colar Estrela'
      })
    )
    expect(stored()[0]).toEqual({ slug: 'colar-estrela', quantity: 2 })
    fireEvent.click(
      screen.getByRole('button', { name: 'Diminuir quantidade de Anel Lua' })
    )
    expect(stored()[1]).toEqual({ slug: 'anel-lua', quantity: 1 })

    fireEvent.click(
      screen.getByRole('button', { name: 'Remover Colar Estrela do carrinho' })
    )
    expect(screen.queryByText('Colar Estrela')).toBeNull()
    expect(stored()).toEqual([{ slug: 'anel-lua', quantity: 1 }])
  })

  it('mostra estado vazio com link para o catálogo', async () => {
    renderView()
    expect(await screen.findByText('Seu carrinho está vazio')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'Ver o catálogo' }).getAttribute('href')
    ).toBe('/catalogo')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('não mostra total como valor final', async () => {
    seed([{ slug: 'colar-estrela', quantity: 2 }])
    renderView()
    await screen.findByText('Colar Estrela')
    expect(
      screen.getByText('O valor final é confirmado no pedido.')
    ).toBeTruthy()
    expect(screen.queryByText(/^total/i)).toBeNull()
    // Subtotal só aparece rotulado como estimativa (2 x 89,90).
    expect(screen.getByText(/Estimativa:\s*R\$\s*179,80/)).toBeTruthy()
  })

  it('peça que não resolve vira "Peça indisponível" com Remover, sem quebrar a página', async () => {
    seed([
      { slug: 'sumiu', quantity: 1 },
      { slug: 'anel-lua', quantity: 1 }
    ])
    renderView()
    expect(await screen.findByText('Anel Lua')).toBeTruthy()
    expect(screen.getByText('Peça indisponível')).toBeTruthy()
    expect(screen.queryByText(/Estimativa/)).toBeNull()

    const row = screen
      .getByText('Peça indisponível')
      .closest('li') as HTMLElement
    fireEvent.click(within(row).getByRole('button', { name: /Remover/ }))
    await waitFor(() =>
      expect(screen.queryByText('Peça indisponível')).toBeNull()
    )
    expect(stored()).toEqual([{ slug: 'anel-lua', quantity: 1 }])
  })

  it('falha de rede em uma peça não quebra a lista', async () => {
    seed([{ slug: 'anel-lua', quantity: 1 }])
    fetchMock.mockRejectedValue(new TypeError('offline'))
    renderView()
    expect(await screen.findByText('Peça indisponível')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /Remover/ }).length).toBe(1)
  })

  it('fechar o pedido troca a lista pelo código e pelo link, sem nenhum valor', async () => {
    window.localStorage.setItem('luxis_sessao', '1')
    seed([
      { slug: 'colar-estrela', quantity: 1 },
      { slug: 'anel-lua', quantity: 1 }
    ])
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      const path = String(url)
      if (path.endsWith('/auth/session')) {
        return { ...reply(200, {}), headers: new Headers() }
      }
      if (path.endsWith('/orders') && init?.method === 'POST') {
        return {
          ...reply(201, {
            code: 'XYZ789',
            waUrl: 'https://wa.me/55?text=XYZ789',
            assignedTo: {}
          }),
          headers: new Headers({ 'content-type': 'application/json' })
        }
      }
      const slug = decodeURIComponent(path.split('/').pop() as string)
      return slug in CATALOG ? reply(200, CATALOG[slug]) : reply(404)
    })
    renderView()
    await screen.findByText('Colar Estrela')
    fireEvent.click(screen.getByRole('button', { name: 'Fechar o pedido' }))

    expect(await screen.findByText('XYZ789')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Abrir o WhatsApp' })).toBeTruthy()
    expect(screen.queryByText('Colar Estrela')).toBeNull()
    expect(screen.queryByText('Seu carrinho está vazio')).toBeNull()
    expect(document.body.textContent).not.toMatch(/R\$|Estimativa/)
  })
})

describe('CartView com promoção', () => {
  it('promoção vencida ainda no cache sai das linhas e da estimativa', async () => {
    CATALOG['anel-velho'] = {
      ...item('anel-velho', 'Anel Velho', '100.00'),
      promotion: {
        price: '70.00',
        endsAt: new Date(Date.now() - 1000).toISOString(),
        remaining: 5
      }
    }
    seed([{ slug: 'anel-velho', quantity: 2 }])
    renderView()
    expect(await screen.findByText('Anel Velho')).toBeTruthy()
    expect(await screen.findByText('Estimativa: R$ 200,00')).toBeTruthy()
    expect(screen.queryByText(/\(promoção\)/)).toBeNull()
    expect(screen.queryByText(/preço final é o do pedido/i)).toBeNull()
  })

  it('quantidade acima do que resta mostra duas linhas e total informativo', async () => {
    CATALOG['anel-promo'] = {
      ...item('anel-promo', 'Anel Promo', '100.00'),
      promotion: {
        price: '70.00',
        endsAt: new Date(Date.now() + 3600_000).toISOString(),
        remaining: 5
      }
    }
    seed([{ slug: 'anel-promo', quantity: 7 }])
    renderView()
    expect(await screen.findByText('5 × R$ 70,00 (promoção)')).toBeTruthy()
    expect(screen.getByText('2 × R$ 100,00')).toBeTruthy()
    expect(screen.getByText('Estimativa: R$ 550,00')).toBeTruthy()
    expect(screen.getByText(/preço final é o do pedido/i)).toBeTruthy()
  })
})
