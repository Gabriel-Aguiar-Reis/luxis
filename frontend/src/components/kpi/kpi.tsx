'use client'

import type { ReactNode } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  CornerDownLeft,
  Info,
  type LucideIcon,
  Minus
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis
} from 'recharts'
import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from '@/components/ui/tooltip'

export type KpiTrend = 'up' | 'down' | 'neutral'

/*
 * Três formatos de KPI usados em todo o app:
 *  - KpiChart: número + gráfico (mobile empilhado; largo lado a lado)
 *  - KpiStat:  "big number" compacto
 *  - KpiList:  ranking/lista curta com "ver mais"
 * O layout responde ao tamanho do próprio card (container queries), não à tela.
 */

function KpiSurface({
  className,
  children
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        '@container bg-kpi text-kpi-foreground border-kpi-border relative flex min-w-0 flex-col overflow-hidden rounded-2xl border',
        className
      )}
    >
      {children}
    </div>
  )
}

function KpiIcon({
  icon: Icon,
  size = 'md'
}: {
  icon: LucideIcon
  size?: 'sm' | 'md'
}) {
  return (
    <span
      className={cn(
        'bg-kpi-accent text-kpi-accent-foreground dark:bg-kpi-accent-soft dark:text-kpi-accent flex shrink-0 items-center justify-center',
        size === 'md'
          ? 'size-9 rounded-xl [&_svg]:size-[18px]'
          : 'size-6 rounded-md [&_svg]:size-3.5'
      )}
    >
      <Icon />
    </span>
  )
}

function KpiInfo({ text }: { text?: ReactNode }) {
  const t = useTranslations('Kpi')
  if (!text) return null
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={t('moreInfo')}
          className="text-kpi-muted hover:text-kpi-foreground -m-2.5 flex size-11 shrink-0 items-center justify-center rounded-full transition-colors md:-m-1 md:size-6"
        >
          <Info className="size-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-64 text-balance">{text}</TooltipContent>
    </Tooltip>
  )
}

function TrendHint({
  hint,
  trend = 'neutral',
  className
}: {
  hint?: ReactNode
  trend?: KpiTrend
  className?: string
}) {
  if (!hint) return null
  const Icon =
    trend === 'up' ? ArrowUpRight : trend === 'down' ? ArrowDownRight : Minus
  return (
    <span
      className={cn(
        'text-kpi-muted inline-flex min-w-0 items-center gap-0.5 text-xs',
        className
      )}
    >
      <span className="truncate">{hint}</span>
      {trend !== 'neutral' && (
        <Icon
          className={cn(
            'size-3.5 shrink-0',
            trend === 'up' ? 'text-kpi-positive' : 'text-kpi-negative'
          )}
        />
      )}
    </span>
  )
}

function KpiHeader({
  icon,
  title,
  description,
  info
}: {
  icon: LucideIcon
  title: ReactNode
  description?: ReactNode
  info?: ReactNode
}) {
  return (
    <div className="flex items-start gap-2.5">
      <KpiIcon icon={icon} />
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-sm leading-tight font-semibold">
          {title}
        </h3>
        {description && (
          <p className="text-kpi-muted truncate text-xs">{description}</p>
        )}
      </div>
      <KpiInfo text={info} />
    </div>
  )
}

type KpiBaseProps = {
  icon: LucideIcon
  title: ReactNode
  description?: ReactNode
  info?: ReactNode
  isLoading?: boolean
  className?: string
}

export type KpiChartPoint = { label: string; value: number }

export function KpiChart({
  icon,
  title,
  description,
  info,
  value,
  hint,
  trend,
  data,
  variant = 'area',
  formatValue,
  isLoading,
  className
}: KpiBaseProps & {
  value: ReactNode
  hint?: ReactNode
  trend?: KpiTrend
  data: KpiChartPoint[]
  variant?: 'area' | 'bar'
  formatValue?: (value: number) => string
}) {
  return (
    <KpiSurface className={cn('gap-3 p-4', className)}>
      <KpiHeader
        icon={icon}
        title={title}
        description={description}
        info={info}
      />
      <div className="flex min-h-0 flex-1 flex-col gap-3 @md:flex-row @md:items-end">
        <div className="order-2 flex min-w-0 flex-col gap-0.5 @md:order-1 @md:pb-1">
          {isLoading ? (
            <Skeleton className="h-8 w-32" />
          ) : (
            <span className="truncate text-2xl font-bold tracking-tight tabular @lg:text-3xl">
              {value}
            </span>
          )}
          <TrendHint hint={hint} trend={trend} />
        </div>
        <div className="order-1 min-h-24 flex-1 @md:order-2 @md:h-full @md:min-h-20">
          {isLoading ? (
            <Skeleton className="h-full min-h-24 w-full rounded-xl" />
          ) : (
            <KpiMiniChart
              data={data}
              variant={variant}
              formatValue={formatValue}
            />
          )}
        </div>
      </div>
    </KpiSurface>
  )
}

function KpiMiniChart({
  data,
  variant,
  formatValue
}: {
  data: KpiChartPoint[]
  variant: 'area' | 'bar'
  formatValue?: (value: number) => string
}) {
  const t = useTranslations('Kpi')
  if (data.length === 0) {
    return (
      <div className="text-kpi-muted flex h-full min-h-24 items-center justify-center rounded-xl border border-dashed border-current/20 text-xs">
        {t('noData')}
      </div>
    )
  }
  const tooltip = (
    <ChartTooltip
      cursor={{
        fill: 'var(--kpi-accent-soft)',
        stroke: 'var(--kpi-accent)',
        strokeOpacity: 0.3
      }}
      content={({ active, payload }) =>
        active && payload?.length ? (
          <div className="bg-popover text-popover-foreground rounded-md border px-2 py-1 text-xs shadow-md">
            <div className="text-muted-foreground">
              {payload[0].payload.label}
            </div>
            <div className="font-semibold tabular">
              {formatValue
                ? formatValue(Number(payload[0].value))
                : String(payload[0].value)}
            </div>
          </div>
        ) : null
      }
    />
  )
  return (
    <ResponsiveContainer width="100%" height="100%" minHeight={88}>
      {variant === 'bar' ? (
        <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
          <XAxis dataKey="label" hide />
          {tooltip}
          <Bar
            dataKey="value"
            radius={[4, 4, 1, 1]}
            fill="var(--kpi-accent)"
            fillOpacity={0.9}
            maxBarSize={18}
          />
        </BarChart>
      ) : (
        <AreaChart
          data={data}
          margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id="kpi-area" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor="var(--kpi-accent)"
                stopOpacity={0.45}
              />
              <stop
                offset="100%"
                stopColor="var(--kpi-accent)"
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          <XAxis dataKey="label" hide />
          {tooltip}
          <Area
            type="monotone"
            dataKey="value"
            stroke="var(--kpi-accent)"
            strokeWidth={2}
            fill="url(#kpi-area)"
          />
        </AreaChart>
      )}
    </ResponsiveContainer>
  )
}

export function KpiStat({
  icon,
  hint,
  trend,
  info,
  value,
  isLoading,
  className
}: {
  icon: LucideIcon
  /** "Info curta" exibida ao lado do ícone (funciona como título). */
  hint: ReactNode
  trend?: KpiTrend
  info?: ReactNode
  value: ReactNode
  isLoading?: boolean
  className?: string
}) {
  return (
    <KpiSurface className={cn('gap-1.5 px-3.5 py-3', className)}>
      <div className="flex items-center gap-2">
        <KpiIcon icon={icon} size="sm" />
        <TrendHint hint={hint} trend={trend} className="flex-1" />
        <KpiInfo text={info} />
      </div>
      {isLoading ? (
        <Skeleton className="h-7 w-24" />
      ) : (
        <span className="truncate text-2xl font-bold tracking-tight tabular">
          {value}
        </span>
      )}
    </KpiSurface>
  )
}

export type KpiListItem = {
  id: string
  label: ReactNode
  hint?: ReactNode
  value: ReactNode
}

export function KpiList({
  icon,
  title,
  description,
  info,
  items,
  limit = 4,
  onSeeMore,
  seeMoreLabel,
  isLoading,
  className
}: KpiBaseProps & {
  items: KpiListItem[]
  limit?: number
  onSeeMore?: () => void
  seeMoreLabel?: ReactNode
}) {
  const t = useTranslations('Kpi')
  const visible = items.slice(0, limit)
  const button = onSeeMore && (
    <button
      type="button"
      onClick={onSeeMore}
      className="bg-kpi-accent text-kpi-accent-foreground dark:bg-kpi-accent-soft dark:text-kpi-accent mx-auto inline-flex h-11 items-center gap-1.5 rounded-md px-4 text-xs font-semibold transition-opacity hover:opacity-85 md:h-7 md:px-3 @md:mx-0"
    >
      <CornerDownLeft className="size-3.5" />
      {seeMoreLabel ?? t('seeMore')}
    </button>
  )

  return (
    <KpiSurface className={cn('p-4', className)}>
      <div className="flex min-h-0 flex-1 flex-col gap-3 @md:flex-row @md:gap-5">
        <div className="flex flex-col gap-3 @md:w-[42%] @md:shrink-0 @md:justify-between">
          <KpiHeader
            icon={icon}
            title={title}
            description={description}
            info={info}
          />
          <div className="hidden @md:block">{button}</div>
        </div>
        <ul className="flex min-w-0 flex-1 flex-col gap-1.5">
          {isLoading ? (
            Array.from({ length: limit }).map((_, i) => (
              <li key={i}>
                <Skeleton className="h-8 w-full" />
              </li>
            ))
          ) : visible.length === 0 ? (
            <li className="text-kpi-muted flex flex-1 items-center justify-center py-4 text-xs">
              {t('noData')}
            </li>
          ) : (
            visible.map((item, index) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3"
                style={{
                  opacity: index === 0 ? 1 : Math.max(0.45, 0.8 - index * 0.1)
                }}
              >
                <div className="min-w-0">
                  <div
                    className={cn(
                      'truncate text-sm leading-tight',
                      index === 0
                        ? 'font-semibold'
                        : 'text-kpi-muted font-medium'
                    )}
                  >
                    {item.label}
                  </div>
                  {item.hint && (
                    <div className="text-kpi-muted truncate text-[11px] leading-tight">
                      {item.hint}
                    </div>
                  )}
                </div>
                <span
                  className={cn(
                    'shrink-0 text-sm font-semibold tabular',
                    index === 0 ? 'text-kpi-accent' : 'text-kpi-muted'
                  )}
                >
                  {item.value}
                </span>
              </li>
            ))
          )}
          {!isLoading && items.length > limit && (
            <li className="text-kpi-muted text-center text-xs leading-none">
              …
            </li>
          )}
        </ul>
        {button && <div className="flex @md:hidden">{button}</div>}
      </div>
    </KpiSurface>
  )
}
