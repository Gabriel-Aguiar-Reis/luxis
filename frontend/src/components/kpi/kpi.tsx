'use client'

import {
  createContext,
  type ReactNode,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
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
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/components/ui/popover'

export type KpiTrend = 'up' | 'down' | 'neutral'

/*
 * Três formatos de KPI usados em todo o app:
 *  - KpiChart: card baixo, número grande à esquerda e mini gráfico à direita
 *  - KpiStat:  "big number" compacto (largura intrínseca, 170–230 px)
 *  - KpiList:  ranking/lista curta empilhada, com "ver mais" centralizado
 * Dentro de uma KpiStrip (topo das listagens) os cards se ajustam à fileira.
 */

/** Ligado pela KpiStrip: os cards ocupam a célula da fileira. */
export const KpiStripContext = createContext(false)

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
          : 'size-7 rounded-lg [&_svg]:size-3.5'
      )}
    >
      <Icon />
    </span>
  )
}

function KpiInfo({ text }: { text?: ReactNode }) {
  const t = useTranslations('Kpi')
  const [open, setOpen] = useState(false)
  if (!text) return null
  // Popover (e não Tooltip): o toque é a interação principal no mobile e o
  // Tooltip do Radix só abre com hover/foco. No desktop o hover também abre.
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t('moreInfo')}
          onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)}
          className="text-kpi-muted hover:text-kpi-foreground -m-2.5 flex size-11 shrink-0 items-center justify-center rounded-full transition-colors md:-m-1 md:size-6"
        >
          <Info className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        sideOffset={6}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="bg-foreground text-background block w-fit max-w-64 rounded-md px-3 py-1.5 text-xs text-balance ring-0"
      >
        {text}
      </PopoverContent>
    </Popover>
  )
}

/**
 * Big number que nunca é cortado: o card mantém o tamanho e a fonte diminui
 * (a partir do tamanho definido pelas classes do pai) até o valor caber.
 */
function KpiFitValue({
  children,
  className
}: {
  children: ReactNode
  className?: string
}) {
  const boxRef = useRef<HTMLSpanElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const box = boxRef.current
    const text = textRef.current
    if (!box || !text) return
    const fit = () => {
      text.style.fontSize = '1em'
      const available = box.clientWidth
      const natural = text.scrollWidth
      if (available > 0 && natural > available) {
        text.style.fontSize = `${Math.floor((available / natural) * 100) / 100}em`
      }
    }
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    return () => observer.disconnect()
  })

  return (
    <span
      ref={boxRef}
      className={cn('block min-w-0 overflow-hidden', className)}
    >
      <span ref={textRef} className="inline-block whitespace-nowrap">
        {children}
      </span>
    </span>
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
          <p className="text-kpi-muted mt-0.5 truncate text-xs">
            {description}
          </p>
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

/**
 * Card baixo: cabeçalho e número grande à esquerda, mini gráfico à direita
 * ocupando a altura toda (referência: "Faturamento").
 */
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
    <KpiSurface
      className={cn('flex-row gap-3 p-3.5 md:min-h-32 md:p-4', className)}
    >
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 md:gap-3">
        <div className="flex items-start gap-2.5">
          <KpiIcon icon={icon} />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm leading-tight font-semibold">
              {title}
            </h3>
            {description && (
              <p className="text-kpi-muted mt-0.5 truncate text-xs">
                {description}
              </p>
            )}
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          {isLoading ? (
            <Skeleton className="h-8 w-28" />
          ) : (
            <KpiFitValue className="text-xl font-bold tracking-tight tabular @[19rem]:text-2xl @[28rem]:text-3xl">
              {value}
            </KpiFitValue>
          )}
          <TrendHint hint={hint} trend={trend} />
        </div>
      </div>
      <div className="flex w-[38%] max-w-56 shrink-0 flex-col items-end gap-1">
        <KpiInfo text={info} />
        <div className="relative min-h-14 w-full flex-1">
          {isLoading ? (
            <Skeleton className="absolute inset-0 rounded-xl" />
          ) : (
            <div className="absolute inset-0">
              <KpiMiniChart
                data={data}
                variant={variant}
                formatValue={formatValue}
              />
            </div>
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
  const gradientId = `kpi-area-${useId().replace(/:/g, '')}`
  if (data.length === 0 || data.every((point) => point.value === 0)) {
    return (
      <div className="text-kpi-muted flex h-full items-center justify-center rounded-xl border border-dashed border-current/20 px-2 text-center text-[11px] leading-tight">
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
      wrapperStyle={{ zIndex: 20 }}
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
    <ResponsiveContainer width="100%" height="100%" minHeight={48}>
      {variant === 'bar' ? (
        <BarChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <XAxis dataKey="label" hide />
          {tooltip}
          <Bar
            dataKey="value"
            radius={[4, 4, 1, 1]}
            fill="var(--kpi-accent)"
            fillOpacity={0.9}
            maxBarSize={14}
            minPointSize={2}
          />
        </BarChart>
      ) : (
        <AreaChart
          data={data}
          margin={{ top: 4, right: 2, bottom: 0, left: 2 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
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
            fill={`url(#${gradientId})`}
          />
        </AreaChart>
      )}
    </ResponsiveContainer>
  )
}

/**
 * "Big number" compacto: ícone + rótulo curto, valor e (opcional) uma linha
 * de apoio. Com `details` vira botão que abre a lista (ex.: KpiList).
 */
export function KpiStat({
  icon,
  hint,
  sub,
  trend,
  info,
  value,
  tone = 'default',
  details,
  detailsLabel,
  isLoading,
  className
}: {
  icon: LucideIcon
  /** "Info curta" exibida ao lado do ícone (funciona como título). */
  hint: ReactNode
  /** Linha de apoio abaixo do valor (ex.: "+12% vs mês anterior"). */
  sub?: ReactNode
  trend?: KpiTrend
  info?: ReactNode
  value: ReactNode
  /** `alert`: valor em destaque negativo (ex.: parcelas atrasadas). */
  tone?: 'default' | 'alert'
  /** Conteúdo aberto num popover ao tocar no card. */
  details?: ReactNode
  /** Nome acessível do botão quando há `details`. */
  detailsLabel?: string
  isLoading?: boolean
  className?: string
}) {
  const inStrip = useContext(KpiStripContext)
  const [open, setOpen] = useState(false)
  const content = (
    <>
      <div className="flex items-center gap-2">
        <KpiIcon icon={icon} size="sm" />
        <TrendHint
          hint={hint}
          trend={sub ? 'neutral' : trend}
          className="flex-1 font-medium"
        />
        {details ? (
          <span className="text-kpi-muted -mr-0.5 shrink-0">
            {open ? (
              <ChevronUp className="size-4" />
            ) : (
              <ChevronDown className="size-4" />
            )}
          </span>
        ) : (
          <KpiInfo text={info} />
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        {isLoading ? (
          <Skeleton className="h-7 w-24" />
        ) : (
          <KpiFitValue
            className={cn(
              'text-2xl leading-tight font-bold tracking-tight tabular',
              tone === 'alert' && 'text-kpi-negative'
            )}
          >
            {value}
          </KpiFitValue>
        )}
        {sub ? (
          isLoading ? (
            <Skeleton className="h-4 w-20" />
          ) : (
            <TrendHint hint={sub} trend={trend} className="h-4" />
          )
        ) : (
          // Mantém o valor na mesma altura dos cards vizinhos que têm apoio.
          inStrip && <span aria-hidden className="h-4" />
        )}
      </div>
    </>
  )
  const sizing = inStrip
    ? 'h-full w-full'
    : 'w-full min-w-[170px] max-w-[230px]'
  const surfaceClass = cn(
    'justify-between gap-2 px-3.5 py-3',
    sizing,
    className
  )

  if (!details) {
    return <KpiSurface className={surfaceClass}>{content}</KpiSurface>
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={detailsLabel}
          className={cn(
            'bg-kpi text-kpi-foreground border-kpi-border hover:border-kpi-accent/40 focus-visible:ring-ring/50 data-[state=open]:border-kpi-accent/50 relative flex min-w-0 flex-col overflow-hidden rounded-2xl border text-left transition-colors outline-none focus-visible:ring-3',
            surfaceClass
          )}
        >
          {content}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[min(20rem,calc(100vw-1.5rem))] gap-0 bg-transparent p-0 shadow-xl ring-0"
      >
        {details}
      </PopoverContent>
    </Popover>
  )
}

export type KpiListItem = {
  id: string
  label: ReactNode
  hint?: ReactNode
  value: ReactNode
}

/**
 * Lista curta sempre empilhada: cabeçalho, itens (o primeiro em destaque,
 * os demais esmaecendo) e "Ver mais" centralizado. Sem `onSeeMore`, o botão
 * expande a própria lista.
 */
export function KpiList({
  icon,
  title,
  description,
  info,
  items,
  limit = 5,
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
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? items : items.slice(0, limit)
  const canExpand = !onSeeMore && items.length > limit
  const showButton = !isLoading && (onSeeMore || canExpand)

  return (
    <KpiSurface className={cn('gap-3 p-4', className)}>
      <KpiHeader
        icon={icon}
        title={title}
        description={description}
        info={info}
      />
      <ul
        className={cn(
          'flex min-w-0 flex-1 flex-col gap-2',
          expanded && 'scrollbar-thin max-h-72 overflow-y-auto pr-1'
        )}
      >
        {isLoading ? (
          Array.from({ length: Math.min(limit, 4) }).map((_, i) => (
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
                opacity:
                  index === 0 ? 1 : Math.max(0.5, 0.92 - (index - 1) * 0.1)
              }}
            >
              <div className="min-w-0">
                <div
                  className={cn(
                    'truncate text-sm leading-tight',
                    index === 0 ? 'font-semibold' : 'font-medium'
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
                  index === 0 ? 'text-kpi-accent' : 'text-kpi-foreground/80'
                )}
              >
                {item.value}
              </span>
            </li>
          ))
        )}
      </ul>
      {showButton && (
        <button
          type="button"
          onClick={onSeeMore ?? (() => setExpanded((value) => !value))}
          className="bg-kpi-accent text-kpi-accent-foreground dark:bg-kpi-accent-soft dark:text-kpi-accent mx-auto inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-opacity hover:opacity-85 md:h-8 md:px-3.5"
        >
          {expanded ? (
            <ChevronUp className="size-3.5" />
          ) : (
            <CornerDownLeft className="size-3.5" />
          )}
          {expanded ? t('seeLess') : (seeMoreLabel ?? t('seeMore'))}
        </button>
      )}
    </KpiSurface>
  )
}
