import { fireEvent, render, screen, within } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadMessages } from '@/lib/i18n/load-messages'
import { DataTable } from './data-table'
import { createDataTableColumnHelper } from './features'

vi.mock('@/lib/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/">{children}</a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/pt/home'
}))

type Row = { id: string; name: string; arrival: string }

const helper = createDataTableColumnHelper<Row>()
const columns = [
  helper.accessor('name', { header: 'Modelo', size: 200 }),
  helper.accessor('arrival', {
    header: 'Chegada do lote',
    size: 120,
    meta: { align: 'end' }
  })
]
const data: Row[] = [
  // Fora de ordem de propósito: o teste de ordenação precisa mudar algo
  { id: '2', name: 'Colar', arrival: '2026-10-01' },
  { id: '1', name: 'Anel', arrival: '2026-11-13' }
]

async function renderTable() {
  const messages = await loadMessages('pt')
  return render(
    <NextIntlClientProvider locale="pt" messages={messages as never}>
      <DataTable
        data={data}
        columns={columns as never}
        getRowId={(row) => row.id}
        exportFileName="teste"
      />
    </NextIntlClientProvider>
  )
}

const header = (name: string) =>
  screen.getByRole('columnheader', { name: new RegExp(name) })

describe('cabeçalho de coluna', () => {
  beforeEach(() => {
    localStorage.clear()
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    }) as never
  })

  it('não põe nada em linha com o título no mouse: ações flutuam (absolutas)', async () => {
    await renderTable()
    const th = header('Chegada do lote')
    const root = th.querySelector('[data-slot=column-header]')
    expect(root).toHaveClass('relative')
    // Ícone de ordenar e menu viram absolutos com mouse (pointer-fine) e só
    // aparecem com hover ou foco por teclado no cabeçalho
    const sortIcon = th.querySelector('[data-slot=column-sort-icon]')
    expect(sortIcon?.className).toContain('pointer-fine:absolute')
    const menu = within(th).getByRole('button', {
      name: 'Coluna “Chegada do lote”'
    })
    expect(menu.className).toContain('pointer-fine:absolute')
    expect(menu.className).toContain(
      'pointer-fine:group-has-[:focus-visible]/th:opacity-100'
    )
    // Fundo em degradê na cor do cabeçalho, decorativo
    const backdrop = th.querySelector('[data-slot=column-actions-backdrop]')
    expect(backdrop).toHaveAttribute('aria-hidden', 'true')
    expect(backdrop?.className).toContain('from-surface')
  })

  it('ordena pelo título, anuncia com aria-sort e mostra a seta discreta', async () => {
    await renderTable()
    const th = header('Modelo')
    expect(th).toHaveAttribute('aria-sort', 'none')
    expect(
      th.querySelector('[data-slot=column-sort-indicator]')
    ).not.toBeInTheDocument()

    fireEvent.click(within(th).getByRole('button', { name: /^Modelo/ }))

    expect(header('Modelo')).toHaveAttribute('aria-sort', 'ascending')
    const indicator = header('Modelo').querySelector(
      '[data-slot=column-sort-indicator]'
    )
    expect(indicator).toHaveAttribute('aria-hidden', 'true')
    // Sobreposta (absoluta), não ocupa espaço do título
    expect(indicator).toHaveClass('absolute')
    const cells = screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).queryByText(/Anel|Colar/)?.textContent)
    expect(cells).toEqual(['Anel', 'Colar'])
  })

  it('abre o menu da coluna pelo teclado', async () => {
    await renderTable()
    const menu = within(header('Modelo')).getByRole('button', {
      name: 'Coluna “Modelo”'
    })
    menu.focus()
    fireEvent.keyDown(menu, { key: 'Enter' })
    expect(
      await screen.findByRole('menuitem', { name: /Ordem decrescente/ })
    ).toBeInTheDocument()
  })

  it('mantém a alça de redimensionar', async () => {
    await renderTable()
    expect(
      within(header('Modelo')).getByRole('separator', { hidden: true })
    ).toBeInTheDocument()
  })
})
