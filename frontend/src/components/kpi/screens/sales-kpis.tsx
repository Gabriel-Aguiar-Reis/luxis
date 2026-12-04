'use client'

import { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import {
  AlarmClock,
  CalendarClock,
  ClipboardCheck,
  Receipt,
  Wallet
} from 'lucide-react'
import { KpiChart, KpiList, KpiStat } from '@/components/kpi/kpi'
import { KpiStrip } from '@/components/kpi/kpi-strip'
import { useKpiFormat, useNow } from '@/components/kpi/use-kpi-format'
import { useSalesSummary } from '@/hooks/use-sales'
import { salesMetricsFromSummary } from '@/lib/kpi/summary-metrics'

/** Vendas: faturamento do mês, ticket, a receber, atrasadas e a confirmar. */
export function SalesKpis({ role }: { role: 'ADMIN' | 'RESELLER' }) {
  const t = useTranslations('PageKpis')
  const f = useKpiFormat()
  const now = useNow()
  const { data: summary, isLoading } = useSalesSummary()

  const m = useMemo(
    () =>
      salesMetricsFromSummary(
        summary ?? { daily: [], byStatus: [], topOverdue: [] },
        now
      ),
    [summary, now]
  )

  const overdueItems = m.overdueList.map(({ sale, outstanding }) => ({
    id: sale.id,
    label: sale.customerName || sale.customerId,
    hint:
      role === 'ADMIN'
        ? `${sale.resellerName} · ${f.date(sale.saleDate)}`
        : f.date(sale.saleDate),
    value: f.currency(outstanding)
  }))

  return (
    <KpiStrip
      id={`sales-${role.toLowerCase()}`}
      highlight={
        <KpiChart
          icon={Wallet}
          title={t('sales.revenue.title')}
          description={t('sales.revenue.description')}
          info={t('sales.revenue.info')}
          value={f.currency(m.revenue)}
          hint={f.vsPrevious(m.revenueComparison)}
          trend={m.revenueComparison.trend}
          data={f.series(m.revenueSeries)}
          formatValue={f.currency}
          isLoading={isLoading}
        />
      }
    >
      <KpiStat
        icon={Receipt}
        hint={t('sales.ticket.hint')}
        info={t('sales.ticket.info', { count: m.salesCount })}
        value={f.currency(m.ticket)}
        sub={f.vsPrevious(m.ticketComparison)}
        trend={m.ticketComparison.trend}
        isLoading={isLoading}
      />
      <KpiStat
        icon={CalendarClock}
        hint={t('sales.receivable.hint')}
        info={t('sales.receivable.info')}
        value={f.currency(m.receivable)}
        sub={t('units.sales', { count: m.receivableCount })}
        isLoading={isLoading}
      />
      <KpiStat
        icon={AlarmClock}
        hint={t('sales.overdue.hint')}
        value={f.currency(m.overdue)}
        sub={t('units.sales', { count: m.overdueCount })}
        tone={m.overdueCount > 0 ? 'alert' : 'default'}
        isLoading={isLoading}
        detailsLabel={t('sales.overdue.title')}
        details={
          <KpiList
            icon={AlarmClock}
            title={t('sales.overdue.title')}
            description={t('sales.overdue.description')}
            info={t('sales.overdue.info')}
            items={overdueItems}
          />
        }
      />
      <KpiStat
        icon={ClipboardCheck}
        hint={t('sales.toConfirm.hint')}
        info={t(
          `sales.toConfirm.info.${role === 'ADMIN' ? 'admin' : 'reseller'}`
        )}
        value={f.number(m.toConfirmCount)}
        sub={f.currency(m.toConfirmValue)}
        isLoading={isLoading}
      />
    </KpiStrip>
  )
}
