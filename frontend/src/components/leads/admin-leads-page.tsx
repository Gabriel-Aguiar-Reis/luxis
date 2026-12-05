'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { AdminLeadsTable } from '@/components/leads/admin-leads-table'
import { type LeadPeriod, LeadKpis } from '@/components/leads/lead-kpis'
import { KpiStripBody } from '@/components/kpi/kpi-strip'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/stores/use-auth-store'

const PERIODS: LeadPeriod[] = ['30', '90', 'all']

/** Seletor do período dos KPIs (a tabela tem o próprio filtro de data). */
export function LeadPeriodToggle({
  value,
  onChange
}: {
  value: LeadPeriod
  onChange: (period: LeadPeriod) => void
}) {
  const t = useTranslations('AdminLeads.period')
  return (
    <div
      role="group"
      aria-label={t('label')}
      className="flex items-center gap-2 border-b px-3 py-2 md:px-4"
    >
      {PERIODS.map((period) => (
        <Button
          key={period}
          size="sm"
          variant={value === period ? 'default' : 'outline'}
          aria-pressed={value === period}
          onClick={() => onChange(period)}
        >
          {t(period)}
        </Button>
      ))}
    </div>
  )
}

/** Leads do site (só ADMIN): KPIs no topo e tabela com filtros. */
export function AdminLeadsPage() {
  const t = useTranslations('AdminLeads')
  const isAdmin = useAuthStore((state) => state.user?.role === 'ADMIN')
  const [period, setPeriod] = useState<LeadPeriod>('30')

  if (!isAdmin) {
    return <p className="text-muted-foreground p-4 text-sm">{t('adminOnly')}</p>
  }

  return (
    <>
      <LeadPeriodToggle value={period} onChange={setPeriod} />
      <LeadKpis period={period} />
      <KpiStripBody>
        <AdminLeadsTable />
      </KpiStripBody>
    </>
  )
}
