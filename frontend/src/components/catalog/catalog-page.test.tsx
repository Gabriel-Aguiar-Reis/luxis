import { fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadMessages } from '@/lib/i18n/load-messages'
import { publicationState, siteCatalogUrl } from '@/lib/catalog-page'
import { CatalogPage } from './catalog-page'

let role: 'ADMIN' | 'ASSISTANT' = 'ADMIN'
vi.mock('@/stores/use-auth-store', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ user: { role } })
}))

const future = new Date(Date.now() + 86_400_000).toISOString()
const past = '2026-01-01T10:00:00.000Z'
const model = (id: string, name: string, extra: Record<string, unknown> = {}) =>
  ({
    id,
    name: { value: name },
    slug: id,
    categoryId: 'c1',
    publishedAt: null,
    isFeatured: false,
    sortOrder: 0,
    images: [],
    ...extra
  }) as never

const photo = [{ url: 'https://x/1.jpg' }]
const models = [
  // publicado, com foto e peça: saudável, em destaque
  model('ok', 'Anel Ok', {
    publishedAt: past,
    images: photo,
    isFeatured: true,
    sortOrder: 1
  }),
  // publicado sem foto: problema
  model('semfoto', 'Brinco Sem Foto', { publishedAt: past, sortOrder: 2 }),
  // agendado
  model('agendado', 'Colar Agendado', { publishedAt: future, images: photo }),
  // rascunho
  model('rascunho', 'Pulseira Rascunho')
]
const summary = [
  { modelId: 'ok', status: 'IN_STOCK', count: 3 },
  { modelId: 'semfoto', status: 'IN_STOCK', count: 1 },
  { modelId: 'agendado', status: 'IN_STOCK', count: 1 }
]

vi.mock('@/hooks/use-categories', () => ({
  useGetCategories: () => ({
    data: [{ id: 'c1', name: { value: 'Anéis' } }],
    isLoading: false,
    isError: false,
    refetch: vi.fn()
  })
}))
vi.mock('@/hooks/use-product-models', () => ({
  useGetModels: () => ({
    data: models,
    isLoading: false,
    isError: false,
    refetch: vi.fn()
  })
}))
vi.mock('@/hooks/use-products', () => ({
  useProductsSummary: () => ({ data: summary, isLoading: false })
}))
vi.mock('@/components/layout/command-menu', () => ({
  useRegisterCommandRecords: vi.fn()
}))
vi.mock('@/components/kpi/kpi-strip', () => ({
  KpiStrip: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="kpis">{children}</div>
  ),
  KpiStripBody: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  )
}))
vi.mock('@/components/kpi/kpi', () => ({
  KpiStat: ({ hint, value }: { hint: string; value: string }) => (
    <div data-testid="kpi">
      <span>{hint}</span>
      <b>{value}</b>
    </div>
  )
}))
vi.mock('@/components/models/catalog-dialog', () => ({
  CatalogDialog: ({
    model: selected,
    isOpen
  }: {
    model?: { id: string }
    isOpen: boolean
  }) => (isOpen ? <div data-testid="dialog">{selected?.id}</div> : null)
}))

type MockRow = { id: string; modelName: string; state: string }
// DataTable simplificada: visões, linhas e ações de linha.
vi.mock('@/components/data-table/data-table', () => ({
  DataTable: (props: {
    data: MockRow[]
    storageKey: string
    views: { id: string; label: string; filter?: (row: MockRow) => boolean }[]
    rowActions: (
      row: MockRow
    ) => { id: string; label: string; onSelect: () => void }[]
  }) => {
    const [view, setView] = useState('all')
    const active = props.views.find((v) => v.id === view)
    const rows = props.data.filter((row) => active?.filter?.(row) ?? true)
    return (
      <div data-testid={props.storageKey}>
        {props.views.map((v) => (
          <button key={v.id} type="button" onClick={() => setView(v.id)}>
            {v.label}
          </button>
        ))}
        {rows.map((row) => (
          <div key={row.id} data-testid="row">
            <span>{row.modelName}</span>
            {props.rowActions(row).map((action) => (
              <button
                key={action.id}
                type="button"
                aria-label={`${action.label}: ${row.modelName}`}
                onClick={action.onSelect}
              >
                {action.label}
              </button>
            ))}
          </div>
        ))}
      </div>
    )
  }
}))

async function renderPage() {
  const messages = await loadMessages('pt')
  return render(
    <NextIntlClientProvider locale="pt" messages={messages as never}>
      <CatalogPage />
    </NextIntlClientProvider>
  )
}

const rowNames = () =>
  screen
    .getAllByTestId('row')
    .map((row) => row.querySelector('span')?.textContent)

beforeEach(() => {
  role = 'ADMIN'
})

describe('página Catálogo', () => {
  it('mostra cabeçalho, contadores e saúde com os dados de exemplo', async () => {
    await renderPage()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Catálogo' })
    ).toBeTruthy()
    const kpis = screen.getAllByTestId('kpi').map((el) => el.textContent)
    expect(kpis).toEqual([
      'Publicados2', // ok + sem foto (o agendado ainda não está no ar)
      'Não publicados2', // agendado + rascunho
      'Com problema1',
      'Em destaque1'
    ])
    // relatório de saúde: o publicado sem foto, com atalho "Corrigir"
    expect(
      screen.getByRole('region', { name: 'Saúde do catálogo' })
    ).toBeTruthy()
    expect(screen.getByText('Sem foto')).toBeTruthy()
    expect(screen.getByTestId('admin-catalog')).toBeTruthy()
    expect(screen.getAllByTestId('row')).toHaveLength(4)
  })

  it('as visões filtram a tabela', async () => {
    await renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Publicados' }))
    expect(rowNames()).toEqual(['Anel Ok', 'Brinco Sem Foto'])
    fireEvent.click(screen.getByRole('button', { name: 'Não publicados' }))
    expect(rowNames()).toEqual(['Colar Agendado', 'Pulseira Rascunho'])
    fireEvent.click(screen.getByRole('button', { name: 'Em destaque' }))
    expect(rowNames()).toEqual(['Anel Ok'])
    fireEvent.click(screen.getByRole('button', { name: 'Com problema' }))
    expect(rowNames()).toEqual(['Brinco Sem Foto'])
    fireEvent.click(screen.getByRole('button', { name: 'Todos' }))
    expect(screen.getAllByTestId('row')).toHaveLength(4)
  })

  it('"Editar no catálogo" abre o diálogo do modelo', async () => {
    await renderPage()
    expect(screen.queryByTestId('dialog')).toBeNull()
    fireEvent.click(
      screen.getByRole('button', { name: 'Editar no catálogo: Colar Agendado' })
    )
    expect(screen.getByTestId('dialog').textContent).toBe('agendado')
  })

  it('o atalho "Corrigir" da saúde abre o diálogo do modelo afetado', async () => {
    await renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Corrigir' }))
    expect(screen.getByTestId('dialog').textContent).toBe('semfoto')
  })

  it('"Ver no site" só existe para modelos publicados', async () => {
    await renderPage()
    expect(
      screen.getByRole('button', { name: 'Ver no site: Anel Ok' })
    ).toBeTruthy()
    expect(
      screen.queryByRole('button', { name: 'Ver no site: Colar Agendado' })
    ).toBeNull()
    expect(
      screen.queryByRole('button', { name: 'Ver no site: Pulseira Rascunho' })
    ).toBeNull()
  })

  it('bloqueia quem não é ADMIN', async () => {
    role = 'ASSISTANT'
    await renderPage()
    expect(
      screen.getByText('Só a administradora gerencia o catálogo do site.')
    ).toBeTruthy()
    expect(screen.queryByTestId('admin-catalog')).toBeNull()
  })
})

describe('lib/catalog-page', () => {
  it('classifica a publicação', () => {
    const now = new Date('2026-06-01T00:00:00Z')
    expect(publicationState({ publishedAt: null }, now)).toBe('draft')
    expect(publicationState({ publishedAt: '2026-01-01T00:00:00Z' }, now)).toBe(
      'published'
    )
    expect(publicationState({ publishedAt: '2026-07-01T00:00:00Z' }, now)).toBe(
      'scheduled'
    )
  })

  it('monta o endereço no site', () => {
    expect(siteCatalogUrl('anel', 'https://exemplo.com.br//')).toBe(
      'https://exemplo.com.br/catalogo/anel'
    )
    expect(siteCatalogUrl('anel', '')).toBe(
      'http://localhost:3002/catalogo/anel'
    )
    expect(siteCatalogUrl('anel', 'javascript:alert(1)')).toBe(
      'http://localhost:3002/catalogo/anel'
    )
    expect(siteCatalogUrl(undefined, 'https://exemplo.com.br')).toBeNull()
  })
})
