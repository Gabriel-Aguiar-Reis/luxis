import { fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HelpPage } from '@/components/help/help-page'
import { loadMessages } from '@/lib/i18n/load-messages'
import { useAuthStore } from '@/stores/use-auth-store'
import { OnboardingModal } from './onboarding-modal'
import { OnboardingProvider } from './onboarding-provider'

vi.mock('@/lib/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
  usePathname: () => '/my-space',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() })
}))

async function renderWithIntl(ui: React.ReactElement) {
  const messages = await loadMessages('pt')
  return render(
    <NextIntlClientProvider locale="pt" messages={messages as never}>
      <OnboardingProvider>{ui}</OnboardingProvider>
    </NextIntlClientProvider>
  )
}

function loginAs(role: 'ADMIN' | 'ASSISTANT' | 'RESELLER') {
  useAuthStore.setState({
    user: { id: 'u1', role, status: 'ACTIVE' } as never,
    isAuthenticated: true,
    hydrated: true
  })
}

describe('tour de primeiro acesso', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('mostra o tour da revendedora e só conclui em "Pular tour" ou "Concluir"', async () => {
    loginAs('RESELLER')
    await renderWithIntl(<OnboardingModal />)

    expect(
      (await screen.findAllByText('1. Seu estoque')).length
    ).toBeGreaterThan(0)
    expect(screen.getByText('Passo 1 de 5')).toBeInTheDocument()

    // Esc e clique fora não fecham nem concluem
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.getAllByText('1. Seu estoque').length).toBeGreaterThan(0)
    expect(
      localStorage.getItem('luxis-onboarding-complete:RESELLER')
    ).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Pular tour' }))
    expect(localStorage.getItem('luxis-onboarding-complete:RESELLER')).toBe(
      'true'
    )
  })

  it('usa uma chave de conclusão por perfil', async () => {
    localStorage.setItem('luxis-onboarding-complete:ADMIN', 'true')
    loginAs('RESELLER')
    await renderWithIntl(<OnboardingModal />)
    expect(
      (await screen.findAllByText('1. Seu estoque')).length
    ).toBeGreaterThan(0)
  })

  it('suporte vê o tour do suporte', async () => {
    loginAs('ASSISTANT')
    await renderWithIntl(<OnboardingModal />)
    expect((await screen.findAllByText('1. Seu papel')).length).toBeGreaterThan(
      0
    )
  })
})

describe('página de ajuda', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('mostra as seções da revendedora e filtra pela busca', async () => {
    loginAs('RESELLER')
    await renderWithIntl(<HelpPage area="reseller" />)

    expect(
      screen.getByRole('heading', { name: 'Como funciona' })
    ).toBeInTheDocument()
    expect(screen.getByText('Registrar uma venda')).toBeInTheDocument()
    expect(
      screen.getByText('Registrei a venda, mas a peça continua no meu estoque')
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Buscar na ajuda'), {
      target: { value: 'parcela' }
    })
    expect(screen.getByText('Marcar uma parcela como paga')).toBeInTheDocument()
    expect(screen.queryByText('Cadastrar uma cliente')).not.toBeInTheDocument()
  })
})
