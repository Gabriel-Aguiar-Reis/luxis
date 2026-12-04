'use client'

import {
  type ComponentProps,
  type ReactNode,
  useEffect,
  useMemo,
  useState
} from 'react'
import {
  addMilliseconds,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  isAfter,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subMonths,
  subWeeks,
  subYears
} from 'date-fns'
import { useTranslations } from 'next-intl'
import {
  KpiList,
  type KpiChartPoint,
  type KpiTrend
} from '@/components/kpi/kpi'
import { HeaderActions } from '@/components/layout/page-shell'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useFormatters } from '@/lib/use-formatters'
import { cn } from '@/lib/utils'

export type Timeframe = 'week' | 'month' | 'year'

export type DashboardPeriod = {
  timeframe: Timeframe
  start: string
  end: string
  /** Mesmo trecho do período anterior (ex.: dia 1 até "hoje" do mês passado). */
  previousStart: string
  previousEnd: string
}

export function usePeriod(timeframe: Timeframe): DashboardPeriod {
  return useMemo(() => {
    const now = new Date()
    let start: Date
    let end: Date
    let previousStart: Date
    switch (timeframe) {
      case 'week':
        start = startOfWeek(now, { weekStartsOn: 1 })
        end = endOfWeek(now, { weekStartsOn: 1 })
        previousStart = subWeeks(start, 1)
        break
      case 'year':
        start = startOfYear(now)
        end = endOfYear(now)
        previousStart = subYears(start, 1)
        break
      default:
        start = startOfMonth(now)
        end = endOfMonth(now)
        previousStart = subMonths(start, 1)
    }
    const elapsed = now.getTime() - start.getTime()
    const previousEnd = addMilliseconds(previousStart, elapsed)
    const lastOfPrevious = addMilliseconds(start, -1)
    return {
      timeframe,
      start: start.toISOString(),
      end: end.toISOString(),
      previousStart: previousStart.toISOString(),
      previousEnd: (isAfter(previousEnd, lastOfPrevious)
        ? lastOfPrevious
        : previousEnd
      ).toISOString()
    }
  }, [timeframe])
}

export function isInRange(date: string, start: string, end: string) {
  const time = new Date(date).getTime()
  return time >= new Date(start).getTime() && time <= new Date(end).getTime()
}

/**
 * Série do mini gráfico: um ponto por dia (semana/mês) ou por mês (ano), só
 * até hoje, preenchendo com zero os dias sem movimento.
 */
export function useSeries(
  period: DashboardPeriod,
  entries: { date: Date; value: number }[] | undefined
): KpiChartPoint[] {
  const f = useFormatters()
  return useMemo(() => {
    if (!entries) return []
    const byYear = period.timeframe === 'year'
    const keyOf = (d: Date) => format(d, byYear ? 'yyyy-MM' : 'yyyy-MM-dd')
    const totals = new Map<string, number>()
    for (const entry of entries) {
      const key = keyOf(entry.date)
      totals.set(key, (totals.get(key) ?? 0) + entry.value)
    }
    const labelFormat =
      period.timeframe === 'week'
        ? 'EEE, dd MMM'
        : period.timeframe === 'month'
          ? 'dd MMM'
          : 'MMM yyyy'
    const now = new Date()
    const last = new Date(period.end) < now ? new Date(period.end) : now
    const points: KpiChartPoint[] = []
    const cursor = new Date(period.start)
    while (cursor <= last) {
      points.push({
        label: format(cursor, labelFormat, { locale: f.dateLocale }),
        value: totals.get(keyOf(cursor)) ?? 0
      })
      if (byYear) cursor.setMonth(cursor.getMonth() + 1)
      else cursor.setDate(cursor.getDate() + 1)
    }
    return points
  }, [entries, period, f.dateLocale])
}

/** Data "yyyy-MM-dd..." vinda da API como meia-noite UTC, lida no fuso local. */
export function dayFromApi(value: string) {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export type Comparison = { trend: KpiTrend; hint: string; pct?: string }

/** Compara com o período anterior e devolve seta + texto curto. */
export function useCompare() {
  const t = useTranslations('Dashboard')
  const f = useFormatters()
  const pctFmt = useMemo(
    () =>
      new Intl.NumberFormat(f.locale, {
        style: 'percent',
        maximumFractionDigits: 0,
        signDisplay: 'exceptZero'
      }),
    [f.locale]
  )
  return (
    timeframe: Timeframe,
    current: number | undefined,
    previous: number | undefined
  ): Comparison | undefined => {
    if (current === undefined || previous === undefined) return undefined
    if (previous === 0) {
      return current === 0
        ? { trend: 'neutral', hint: t(`current.${timeframe}`) }
        : { trend: 'up', hint: t(`newVsPrevious.${timeframe}`) }
    }
    const ratio = (current - previous) / previous
    const rounded = Math.round(ratio * 100)
    const pct = pctFmt.format(ratio)
    return {
      trend: rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'neutral',
      hint: t(`vsPrevious.${timeframe}`, { pct }),
      pct
    }
  }
}

/** Texto do (i) com a comparação embaixo (o hint do KpiStat é curto demais). */
export function withComparison(info: string, comparison?: Comparison) {
  if (!comparison) return info
  return (
    <>
      {info}
      <span className="mt-1 block font-semibold">{comparison.hint}</span>
    </>
  )
}

export function PeriodToggle({
  value,
  onChange
}: {
  value: Timeframe
  onChange: (value: Timeframe) => void
}) {
  const t = useTranslations('Dashboard.period')
  const options: Timeframe[] = ['week', 'month', 'year']
  return (
    <HeaderActions>
      <ToggleGroup
        type="single"
        size="sm"
        variant="outline"
        spacing={0}
        value={value}
        onValueChange={(next) => next && onChange(next as Timeframe)}
        aria-label={t('label')}
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option}
            value={option}
            aria-label={t(option)}
            className="px-2 sm:px-2.5"
          >
            <span className="sm:hidden">{t(`short.${option}`)}</span>
            <span className="hidden sm:inline">{t(option)}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </HeaderActions>
  )
}

/**
 * Painel: no desktop (xl) ocupa a altura toda sem rolar; abaixo disso vira
 * uma coluna (ou duas) com rolagem natural.
 */
export function DashboardLayout({
  stats,
  statsCount,
  children
}: {
  stats: ReactNode
  statsCount: 5 | 6
  children: ReactNode
}) {
  return (
    <div className="scrollbar-thin flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 md:p-4 xl:overflow-hidden">
      <div
        data-tour-id="kpis"
        className={cn(
          'grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-3',
          statsCount === 6 ? 'xl:grid-cols-6' : 'xl:grid-cols-5'
        )}
      >
        {stats}
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:min-h-0 xl:flex-1 xl:grid-cols-3 xl:grid-rows-2">
        {children}
      </div>
    </div>
  )
}

export const chartClassName = 'min-h-60 xl:min-h-0'

// Medidas do KpiList (padding, cabeçalho, botão, "…" e cada item com dica).
const LIST_ITEM = 38
const LIST_OVERHEAD_STACKED = 32 + 36 + 12 + 12 + 28 + 18
const LIST_OVERHEAD_WIDE = 32 + 18
const LIST_WIDE_MIN = 448

/** KpiList que ajusta `limit` à altura da célula do grid no desktop. */
export function DashboardList(
  props: Omit<ComponentProps<typeof KpiList>, 'limit' | 'className'>
) {
  const [node, setNode] = useState<HTMLDivElement | null>(null)
  const [limit, setLimit] = useState(5)

  useEffect(() => {
    if (!node) return
    const desktop = window.matchMedia('(min-width: 1280px)')
    const update = () => {
      if (!desktop.matches) {
        setLimit(5)
        return
      }
      const { width, height } = node.getBoundingClientRect()
      const overhead =
        width >= LIST_WIDE_MIN ? LIST_OVERHEAD_WIDE : LIST_OVERHEAD_STACKED
      const fit = Math.floor((height - overhead + 6) / LIST_ITEM)
      setLimit(Math.min(10, Math.max(2, fit)))
    }
    const observer = new ResizeObserver(update)
    observer.observe(node)
    desktop.addEventListener('change', update)
    update()
    return () => {
      observer.disconnect()
      desktop.removeEventListener('change', update)
    }
  }, [node])

  return (
    <div ref={setNode} className="flex min-h-0 min-w-0">
      <KpiList {...props} limit={limit} className="flex-1" />
    </div>
  )
}
