// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderIntl } from '../test-utils'
import { LoginForm } from './LoginForm'
import { RecoverForm } from './RecoverForm'

const nav = vi.hoisted(() => ({
  replace: vi.fn(),
  query: '' as string
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: nav.replace, push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(nav.query)
}))

const api = vi.hoisted(() => ({
  login: vi.fn(),
  forgotPassword: vi.fn(),
  resetPassword: vi.fn()
}))
vi.mock('@/lib/account-api', () => api)

const res = (status: number, network = false) => ({
  ok: status >= 200 && status < 300,
  status,
  data: null,
  error: null,
  network
})
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset()
  nav.replace.mockReset()
  nav.query = ''
})
afterEach(cleanup)

describe('LoginForm', () => {
  const submit = (email = 'ana@exemplo.com', password = 'qualquer') => {
    type('E-mail', email)
    type('Senha', password)
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  }

  it('erro é genérico para senha errada e para conta inexistente', async () => {
    renderIntl(<LoginForm />)
    api.login.mockResolvedValue(res(401))
    submit()
    const first = (await screen.findByRole('alert')).textContent
    expect(first).toBe('E-mail ou senha incorretos.')

    api.login.mockResolvedValue(res(400))
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe(first)
    )
    expect(nav.replace).not.toHaveBeenCalled()
  })

  it('sucesso vai para o next interno', async () => {
    nav.query = 'next=%2Fcatalogo%2Fcolar-aurora'
    renderIntl(<LoginForm />)
    api.login.mockResolvedValue(res(200))
    submit()
    await waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith('/catalogo/colar-aurora')
    )
  })

  it.each([
    ['//evil.com'],
    ['https://evil.com'],
    ['/\\evil.com'],
    ['javascript:alert(1)']
  ])('ignora next malicioso %s e vai para /conta', async (evil) => {
    nav.query = `next=${encodeURIComponent(evil)}`
    renderIntl(<LoginForm />)
    api.login.mockResolvedValue(res(200))
    submit()
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/conta'))
  })

  it('tem o link "esqueci a senha" com alvo de toque', () => {
    renderIntl(<LoginForm />)
    const link = screen.getByRole('link', { name: 'Esqueci a senha' })
    expect(link.getAttribute('href')).toBe('/conta/recuperar')
    expect(link.className).toContain('min-h-11')
  })
})

describe('RecoverForm', () => {
  it('mensagem após pedir o código é fixa e a segunda etapa pede código e senha', async () => {
    renderIntl(<RecoverForm />)
    api.forgotPassword.mockResolvedValue(res(202))
    type('E-mail da conta', 'ana@exemplo.com')
    fireEvent.click(screen.getByRole('button', { name: 'Enviar código' }))

    expect((await screen.findByRole('status')).textContent).toBe(
      'Enviamos um código para o e-mail informado, se ele tiver uma conta.'
    )
    expect(screen.getByLabelText('Código de 6 dígitos')).toBeTruthy()
    expect(screen.getByLabelText('Nova senha')).toBeTruthy()
  })

  it('exige a política antes de enviar e conclui com sucesso', async () => {
    renderIntl(<RecoverForm />)
    api.forgotPassword.mockResolvedValue(res(202))
    type('E-mail da conta', 'ana@exemplo.com')
    fireEvent.click(screen.getByRole('button', { name: 'Enviar código' }))
    await screen.findByLabelText('Nova senha')

    type('Código de 6 dígitos', '123456')
    type('Nova senha', 'fraca')
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }))
    expect(screen.getByRole('alert').textContent).toMatch(/10 a 128/)
    expect(api.resetPassword).not.toHaveBeenCalled()

    api.resetPassword.mockResolvedValue(res(200))
    type('Nova senha', 'Abcdefghi1')
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }))
    await screen.findByText('Senha alterada. Entre com a nova senha.')
    expect(api.resetPassword).toHaveBeenCalledWith({
      email: 'ana@exemplo.com',
      code: '123456',
      newPassword: 'Abcdefghi1'
    })
  })

  it('código inválido (400) mostra erro genérico', async () => {
    renderIntl(<RecoverForm />)
    api.forgotPassword.mockResolvedValue(res(202))
    type('E-mail da conta', 'ana@exemplo.com')
    fireEvent.click(screen.getByRole('button', { name: 'Enviar código' }))
    await screen.findByLabelText('Nova senha')
    api.resetPassword.mockResolvedValue(res(400))
    type('Código de 6 dígitos', '000000')
    type('Nova senha', 'Abcdefghi1')
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /Código inválido ou expirado/
    )
  })
})
