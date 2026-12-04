import { act, fireEvent, render, screen } from '@testing-library/react'
import { Tags } from 'lucide-react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  HeaderMenu,
  HeaderMenuItem,
  HeaderMenuProvider
} from '@/components/layout/header-menu'

const center = vi.hoisted(() => ({ unread: [] as unknown[] }))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key
}))
vi.mock('@/components/notifications/notification-center', () => ({
  useNotificationCenter: () => center,
  NotificationsPanel: ({ onNavigate }: { onNavigate?: () => void }) => (
    <button onClick={onNavigate}>panel</button>
  )
}))
vi.mock('@/components/business-rules/business-rules-help', () => ({
  BusinessRulesDialog: ({ open }: { open: boolean }) =>
    open ? <div data-testid="rules" /> : null
}))
// Drawer simples e controlado: o vaul depende de animações que o jsdom não tem.
vi.mock('@/components/ui/drawer', () => ({
  Drawer: ({
    open,
    onOpenChange,
    children
  }: {
    open: boolean
    onOpenChange: (open: boolean) => void
    children: React.ReactNode
  }) => (
    <div>
      {open && children}
      <button data-testid="close" onClick={() => onOpenChange(false)} />
    </div>
  ),
  DrawerContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DrawerHeader: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DrawerTitle: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DrawerDescription: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  )
}))

function setup({
  helpTopic,
  onSelect = vi.fn(),
  closeOnSelect
}: {
  helpTopic?: 'models'
  onSelect?: () => void
  closeOnSelect?: boolean
} = {}) {
  render(
    <HeaderMenuProvider>
      <HeaderMenu area="admin" helpTopic={helpTopic} />
      <HeaderMenuItem
        icon={Tags}
        label="Categorias"
        onSelect={onSelect}
        closeOnSelect={closeOnSelect}
      />
    </HeaderMenuProvider>
  )
  return { onSelect }
}

const openMenu = () =>
  fireEvent.click(screen.getByRole('button', { name: 'open' }))

describe('HeaderMenu', () => {
  beforeEach(() => {
    center.unread = []
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  // Fim da animação de saída do drawer.
  const finishClosing = () => act(() => vi.advanceTimersByTime(600))

  it('não renderiza itens registrados com o drawer fechado', () => {
    setup()
    expect(screen.queryByText('Categorias')).toBeNull()
  })

  it('abre o drawer pelo botão e mostra os itens registrados', () => {
    setup()
    openMenu()
    expect(screen.getByText('Categorias')).toBeTruthy()
  })

  it('onSelect roda só depois do drawer fechar', () => {
    const { onSelect } = setup()
    openMenu()
    fireEvent.click(screen.getByText('Categorias'))
    expect(onSelect).not.toHaveBeenCalled()
    expect(screen.queryByText('Categorias')).toBeNull()
    finishClosing()
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('closeOnSelect=false mantém o drawer aberto e age na hora', () => {
    const { onSelect } = setup({ closeOnSelect: false })
    openMenu()
    fireEvent.click(screen.getByText('Categorias'))
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Categorias')).toBeTruthy()
  })

  it('item com checked vira um switch acessível, sem botão aninhado', () => {
    render(
      <HeaderMenuProvider>
        <HeaderMenu area="admin" />
        <HeaderMenuItem
          icon={Tags}
          label="Indicadores"
          checked
          closeOnSelect={false}
        />
      </HeaderMenuProvider>
    )
    openMenu()
    const row = screen.getByRole('switch', { name: 'Indicadores' })
    expect(row.getAttribute('aria-checked')).toBe('true')
    expect(row.querySelector('button')).toBeNull()
  })

  it('sem helpTopic não mostra a linha de Dúvidas', () => {
    setup()
    openMenu()
    expect(screen.queryByText('help')).toBeNull()
  })

  it('Dúvidas fecha o drawer e abre o diálogo depois', () => {
    setup({ helpTopic: 'models' })
    openMenu()
    fireEvent.click(screen.getByText('help'))
    expect(screen.queryByTestId('rules')).toBeNull()
    finishClosing()
    expect(screen.getByTestId('rules')).toBeTruthy()
  })

  it('mostra a central dentro do drawer e volta ao menu', () => {
    setup()
    openMenu()
    fireEvent.click(screen.getByText('notifications'))
    expect(screen.getByText('panel')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'back' }))
    expect(screen.getByText('Categorias')).toBeTruthy()
  })

  it('ponto de aviso no botão quando há notificações não lidas', () => {
    center.unread = [{}, {}]
    setup()
    expect(
      screen
        .getByRole('button', { name: 'open' })
        .querySelector('[data-unread-dot]')
    ).toBeTruthy()
  })
})
