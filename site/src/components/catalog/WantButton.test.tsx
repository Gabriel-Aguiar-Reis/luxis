// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderIntl } from '../test-utils'
import { WantButton } from './WantButton'

const nav = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn() })
}))

const session = vi.hoisted(() => ({
  status: 'authenticated' as 'unknown' | 'anonymous' | 'authenticated',
  setStatus: vi.fn()
}))
vi.mock('../account/SessionProvider', () => ({
  useSession: () => session
}))

const api = vi.hoisted(() => ({
  checkSession: vi.fn(),
  createOrder: vi.fn(),
  markWaOpened: vi.fn()
}))
vi.mock('@/lib/account-api', () => api)

const res = (
  status: number,
  data: unknown = null,
  error: string | null = null,
  network = false
) => ({
  ok: status >= 200 && status < 300,
  status,
  data,
  error,
  network
})

const WA = 'https://wa.me/5511999998888?text=Ola%20ABC123'
const click = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Quero esta peça' }))

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset()
  api.markWaOpened.mockResolvedValue(res(204))
  nav.push.mockReset()
  session.status = 'authenticated'
  session.setStatus.mockReset()
})
afterEach(cleanup)

describe('WantButton (CTA "Quero esta peça")', () => {
  it('sem sessão leva ao login com next da peça e não cria pedido', async () => {
    session.status = 'anonymous'
    renderIntl(<WantButton slug="colar-aurora" />)
    click()

    await waitFor(() =>
      expect(nav.push).toHaveBeenCalledWith(
        '/conta/entrar?next=%2Fcatalogo%2Fcolar-aurora'
      )
    )
    expect(api.createOrder).not.toHaveBeenCalled()
  })

  it('estado ainda desconhecido: confere a sessão no clique', async () => {
    session.status = 'unknown'
    api.checkSession.mockResolvedValue(false)
    renderIntl(<WantButton slug="colar-aurora" />)
    click()

    await waitFor(() => expect(nav.push).toHaveBeenCalled())
    expect(api.checkSession).toHaveBeenCalled()
    expect(session.setStatus).toHaveBeenCalledWith('anonymous')
  })

  it('com sessão cria o pedido e mostra o código e o link do waUrl', async () => {
    api.createOrder.mockResolvedValue(
      res(201, { code: 'ABC123', waUrl: WA, assignedTo: { type: 'ADMIN' } })
    )
    renderIntl(<WantButton slug="colar-aurora" />)
    click()

    expect((await screen.findByRole('status')).textContent).toBe(
      'Pedido enviado: código ABC123'
    )
    expect(api.createOrder).toHaveBeenCalledWith({
      items: [{ slug: 'colar-aurora', quantity: 1 }]
    })

    const link = screen.getByRole('link', { name: 'Abrir o WhatsApp' })
    expect(link.getAttribute('href')).toBe(WA)
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toContain('noopener')
    // wa-opened só quando a cliente realmente abre o WhatsApp.
    expect(api.markWaOpened).not.toHaveBeenCalled()
    fireEvent.click(link)
    expect(api.markWaOpened).toHaveBeenCalledWith('ABC123')
  })

  it('mostra carregamento enquanto o pedido é criado', async () => {
    let finish: (value: unknown) => void = () => undefined
    api.createOrder.mockReturnValue(
      new Promise((resolve) => (finish = resolve))
    )
    renderIntl(<WantButton slug="x" />)
    click()

    const busy = await screen.findByRole('button', { name: /Enviando/ })
    expect((busy as HTMLButtonElement).disabled).toBe(true)
    finish(res(201, { code: 'A', waUrl: WA, assignedTo: {} }))
    await screen.findByRole('link', { name: 'Abrir o WhatsApp' })
  })

  it('409 PROFILE_INCOMPLETE leva a completar o perfil e volta à peça', async () => {
    api.createOrder.mockResolvedValue(res(409, null, 'PROFILE_INCOMPLETE'))
    renderIntl(<WantButton slug="colar-aurora" />)
    click()

    await waitFor(() =>
      expect(nav.push).toHaveBeenCalledWith(
        '/conta/criar?etapa=perfil&next=%2Fcatalogo%2Fcolar-aurora'
      )
    )
  })

  it('401 volta ao login', async () => {
    api.createOrder.mockResolvedValue(res(401))
    renderIntl(<WantButton slug="colar-aurora" />)
    click()
    await waitFor(() =>
      expect(nav.push).toHaveBeenCalledWith(
        '/conta/entrar?next=%2Fcatalogo%2Fcolar-aurora'
      )
    )
    expect(session.setStatus).toHaveBeenCalledWith('anonymous')
  })

  it.each([
    [res(404), /não está mais disponível/],
    [res(429), /Muitas tentativas/],
    [res(0, null, null, true), /Sem conexão/],
    [res(500), /Não foi possível enviar/]
  ])(
    'erro %# mostra mensagem própria e permite tentar de novo',
    async (result, text) => {
      api.createOrder.mockResolvedValue(result)
      renderIntl(<WantButton slug="x" />)
      click()

      expect((await screen.findByRole('alert')).textContent).toMatch(text)
      expect(
        (
          screen.getByRole('button', {
            name: 'Quero esta peça'
          }) as HTMLButtonElement
        ).disabled
      ).toBe(false)
    }
  )
})
