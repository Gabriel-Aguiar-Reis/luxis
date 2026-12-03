import { render, screen } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ResellerDashboard } from '@/components/dashboard/reseller-dashboard'

vi.mock('recharts', async (original) => {
  const actual = await original<typeof import('recharts')>()
  return {
    ...actual,
    ResponsiveContainer: () => null
  }
})

const idle = { data: undefined, isLoading: false }

vi.mock('next-intl', () => ({
  useLocale: () => 'pt',
  useTranslations: () => (key: string) => key
}))
vi.mock('@/lib/i18n/navigation', () => ({
  useRouter: () => ({ push: vi.fn() })
}))
vi.mock('@/components/layout/page-shell', () => ({
  HeaderActions: ({ children }: { children: React.ReactNode }) => children
}))
vi.mock('@/hooks/use-sales', () => ({
  useGetSales: () => ({ data: [], isLoading: false })
}))
vi.mock('@/hooks/use-kpis', () => ({
  useMonthlySales: () => idle,
  useAverageTicket: () => idle,
  useCurrentInventory: () => idle,
  useTopSellingProducts: () => idle,
  useLongestTimeInInventory: () => idle,
  useReturnsValue: () => ({
    data: { totalValue: '230.50' },
    isLoading: false
  })
}))

beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {}
  })) as unknown as typeof window.matchMedia
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

describe('Painel da revendedora: valor das devoluções', () => {
  it('mostra o valor devolvido em R$ (não a contagem de peças)', () => {
    render(
      <TooltipProvider>
        <ResellerDashboard />
      </TooltipProvider>
    )
    expect(screen.getByText(/R\$\s*230,50/)).toBeTruthy()
  })
})
