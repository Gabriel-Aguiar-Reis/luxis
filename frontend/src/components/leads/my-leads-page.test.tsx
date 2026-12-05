import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { ResellerLeadDto } from '@/api/model'
import { MyLeadsView } from './my-leads-page'

vi.mock('next-intl', () => ({
  useLocale: () => 'pt',
  useTranslations: () => (key: string) => key
}))
vi.mock('@/lib/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  )
}))

const lead = (over: Partial<ResellerLeadDto> = {}): ResellerLeadDto => ({
  id: 'l1',
  code: 'K7M2QX',
  productName: 'Brinco Ouro Pérola',
  status: 'NEW',
  createdAt: new Date().toISOString(),
  customer: { name: 'Maria Souza', phone: '11987654321' },
  ...over
})

function view(over: Partial<React.ComponentProps<typeof MyLeadsView>> = {}) {
  const props: React.ComponentProps<typeof MyLeadsView> = {
    leads: [lead()],
    total: 1,
    page: 1,
    isLoading: false,
    isError: false,
    filter: 'ALL',
    onFilterChange: vi.fn(),
    onPageChange: vi.fn(),
    onRetry: vi.fn(),
    onChangeStatus: vi.fn(),
    ...over
  }
  return { props, ...render(<MyLeadsView {...props} />) }
}

describe('Meus contatos', () => {
  it('mostra peça, cliente, telefone formatado e status', () => {
    view()
    expect(screen.getByText('Brinco Ouro Pérola')).toBeTruthy()
    expect(screen.getByText('Maria Souza')).toBeTruthy()
    expect(screen.getByText('(11) 98765-4321')).toBeTruthy()
    expect(document.querySelector('[data-status="NEW"]')?.textContent).toBe(
      'NEW'
    )
  })

  it('WhatsApp abre wa.me/55 e Ligar usa tel:', () => {
    view()
    const wa = screen.getByText('whatsapp').closest('a')
    expect(wa?.getAttribute('href')).toBe('https://wa.me/5511987654321')
    expect(wa?.getAttribute('rel')).toContain('noopener')
    const tel = screen.getByText('call').closest('a')
    expect(tel?.getAttribute('href')).toBe('tel:+5511987654321')
  })

  it('sem telefone desabilita WhatsApp e Ligar', () => {
    view({
      leads: [lead({ customer: { name: 'Maria', phone: null } })]
    })
    expect(screen.getByText('whatsapp').closest('button')?.disabled).toBe(true)
    expect(screen.getByText('call').closest('button')?.disabled).toBe(true)
  })

  it('NEW oferece só "contatado"', () => {
    const { props } = view()
    expect(screen.queryByText('actions.SOLD')).toBeNull()
    expect(screen.queryByText('actions.LOST')).toBeNull()
    fireEvent.click(screen.getByText('actions.CONTACTED'))
    expect(props.onChangeStatus).toHaveBeenCalledWith('l1', 'CONTACTED')
  })

  it('CONTACTED oferece "vendi" e "perdi", não "contatado"', () => {
    const { props } = view({ leads: [lead({ status: 'CONTACTED' })] })
    expect(screen.queryByText('actions.CONTACTED')).toBeNull()
    fireEvent.click(screen.getByText('actions.SOLD'))
    fireEvent.click(screen.getByText('actions.LOST'))
    expect(props.onChangeStatus).toHaveBeenNthCalledWith(1, 'l1', 'SOLD')
    expect(props.onChangeStatus).toHaveBeenNthCalledWith(2, 'l1', 'LOST')
  })

  it.each(['SOLD', 'LOST', 'EXPIRED'] as const)(
    '%s não tem ações de andamento',
    (status) => {
      view({ leads: [lead({ status })] })
      expect(screen.queryByText(/^actions\./)).toBeNull()
    }
  )

  it('filtra por status (na página carregada)', () => {
    view({
      leads: [
        lead({ id: 'a', productName: 'Anel A', status: 'NEW' }),
        lead({ id: 'b', productName: 'Colar B', status: 'SOLD' })
      ],
      total: 2,
      filter: 'SOLD'
    })
    expect(screen.queryByText('Anel A')).toBeNull()
    expect(screen.getByText('Colar B')).toBeTruthy()
  })

  it('o filtro dispara onFilterChange', () => {
    const { props } = view()
    const group = screen.getByRole('group', { name: 'filterLabel' })
    fireEvent.click(within(group).getByText('SOLD'))
    expect(props.onFilterChange).toHaveBeenCalledWith('SOLD')
  })

  it('filtro sem resultados mostra aviso próprio', () => {
    view({ filter: 'LOST' })
    expect(screen.getByText('emptyFilter')).toBeTruthy()
  })

  it('estado vazio orienta a ativar o recebimento', () => {
    view({ leads: [], total: 0 })
    expect(screen.getByText('empty')).toBeTruthy()
    expect(
      screen.getByText('goToSettings').closest('a')?.getAttribute('href')
    ).toBe('/my-space/settings')
  })

  it('estado de carga', () => {
    view({ leads: [], total: 0, isLoading: true })
    expect(document.querySelector('[data-slot="list-skeleton"]')).toBeTruthy()
    expect(screen.queryByText('empty')).toBeNull()
  })

  it('estado de erro com tentar de novo', () => {
    const { props } = view({ isError: true })
    expect(screen.getByText('errorTitle')).toBeTruthy()
    fireEvent.click(screen.getByRole('button'))
    expect(props.onRetry).toHaveBeenCalled()
  })

  it('pagina quando há mais de uma página', () => {
    const { props } = view({ total: 45, page: 2 })
    fireEvent.click(screen.getByText('next'))
    fireEvent.click(screen.getByText('previous'))
    expect(props.onPageChange).toHaveBeenNthCalledWith(1, 3)
    expect(props.onPageChange).toHaveBeenNthCalledWith(2, 1)
  })
})
