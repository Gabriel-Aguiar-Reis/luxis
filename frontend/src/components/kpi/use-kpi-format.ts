'use client'

import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { useTranslations } from 'next-intl'
import type { KpiChartPoint } from '@/components/kpi/kpi'
import type { Comparison, MonthPoint } from '@/lib/kpi/metrics'
import { useFormatters } from '@/lib/use-formatters'

/** "Agora" fixo durante a vida da tela (evita recalcular a cada render). */
export function useNow() {
  const [now] = useState(() => new Date())
  return now
}

/** Textos e formatos comuns aos indicadores das listagens. */
export function useKpiFormat() {
  const t = useTranslations('PageKpis.common')
  const f = useFormatters()
  return useMemo(() => {
    const pctFmt = new Intl.NumberFormat(f.locale, {
      style: 'percent',
      maximumFractionDigits: 0,
      signDisplay: 'exceptZero'
    })
    const percentFmt = new Intl.NumberFormat(f.locale, {
      style: 'percent',
      maximumFractionDigits: 0
    })
    return {
      ...f,
      percent: (value: number) => percentFmt.format(value),
      /** "+12% vs mês anterior", "Novo neste mês" ou "Igual ao mês anterior". */
      vsPrevious: (comparison: Comparison) =>
        comparison.isNew
          ? t('newThisMonth')
          : comparison.ratio === undefined || comparison.trend === 'neutral'
            ? t('sameAsPrevious')
            : t('vsPrevious', { pct: pctFmt.format(comparison.ratio) }),
      /** Série mensal no formato do mini gráfico (rótulo "dez. 2026"). */
      series: (points: MonthPoint[]): KpiChartPoint[] =>
        points.map((point) => ({
          label: format(point.month, 'MMM yyyy', { locale: f.dateLocale }),
          value: point.value
        }))
    }
  }, [f, t])
}
