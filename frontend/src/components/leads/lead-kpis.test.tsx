import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { LeadKpiSummaryDto, LeadsByResellerDto } from '@/api/model'
import { TooltipProvider } from '@/components/ui/tooltip'
import { LeadKpiView, LeadsByResellerList } from './lead-kpis'

vi.mock('next-intl', () => ({
  useLocale: () => 'pt',
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key
}))
vi.mock('@/components/layout/page-shell', () => ({
  HeaderActions: ({ children }: { children: React.ReactNode }) => children
}))
vi.mock('@/components/layout/header-menu', () => ({
  HeaderMenuItem: () => null
}))

const summary: LeadKpiSummaryDto = {
  totalLeads: 40,
  soldLeads: 5,
  conversionPercent: 12.5,
  avgFirstContactSeconds: 5400,
  adminLeads: 8,
  adminPercent: 20
}

const rows: LeadsByResellerDto[] = [
  {
    resellerId: 'r1',
    resellerName: 'Maria Silva',
    receivedLeads: 10,
    soldLeads: 2,
    conversionPercent: 20,
    avgFirstContactSeconds: 1800
  },
  {
    resellerId: 'r2',
    resellerName: 'Ana Lima',
    receivedLeads: 3,
    soldLeads: 0,
    conversionPercent: 0,
    avgFirstContactSeconds: null
  }
]

describe('KPIs de leads', () => {
  it('mostra total, conversão, tempo até o contato e % administração', () => {
    render(
      <TooltipProvider>
        <LeadKpiView summary={summary} byReseller={rows} isLoading={false} />
      </TooltipProvider>
    )
    expect(screen.getByText('40')).toBeTruthy()
    expect(screen.getByText('12,5%')).toBeTruthy()
    expect(screen.getByText('1 h 30 min')).toBeTruthy()
    expect(screen.getByText('20%')).toBeTruthy()
  })

  it('sem contato registrado mostra traço no tempo', () => {
    render(
      <TooltipProvider>
        <LeadKpiView
          summary={{ ...summary, avgFirstContactSeconds: null }}
          byReseller={[]}
          isLoading={false}
        />
      </TooltipProvider>
    )
    expect(screen.getByText('—')).toBeTruthy()
  })
})

describe('leads por revendedora', () => {
  it('lista recebidos, conversão e tempo de cada revendedora', () => {
    render(<LeadsByResellerList rows={rows} />)
    expect(screen.getByText('Maria Silva')).toBeTruthy()
    expect(screen.getByText('Ana Lima')).toBeTruthy()
    expect(screen.getByText('20%')).toBeTruthy()
    expect(screen.getByText('30 min')).toBeTruthy()
    // Sem contato: traço.
    expect(screen.getByText('—')).toBeTruthy()
  })

  it('estado vazio', () => {
    render(<LeadsByResellerList rows={[]} />)
    expect(screen.getByText('byResellerEmpty')).toBeTruthy()
  })
})
