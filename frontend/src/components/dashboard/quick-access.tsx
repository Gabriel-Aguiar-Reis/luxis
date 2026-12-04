'use client'

import { ArrowUpRight, CircleCheck } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  type AttentionArea,
  type QuickAccessCard as Card,
  buildQuickAccess
} from '@/components/dashboard/attention'
import { AttentionChip } from '@/components/dashboard/attention-ui'
import { PAGE_INDEX } from '@/components/layout/page-index'
import { Skeleton } from '@/components/ui/skeleton'
import type { useAttention } from '@/hooks/use-attention'
import { Link } from '@/lib/i18n/navigation'
import { useFormatters } from '@/lib/use-formatters'
import { cn } from '@/lib/utils'

/** Telas em que "nenhuma pendência" é uma boa notícia (mostra "Em dia"). */
const TRACKED = new Set([
  'sales',
  'shipments',
  'returns',
  'transfers',
  'users',
  'products',
  'inventory'
])

const CARD_TONE: Record<Card['tone'], string> = {
  urgent:
    'border-destructive/40 hover:border-destructive/70 dark:border-destructive/35',
  action: 'border-kpi-accent/35 hover:border-kpi-accent/70',
  info: 'border-kpi-border hover:border-kpi-accent/40',
  neutral: 'border-kpi-border hover:border-kpi-accent/40'
}

const ICON_TONE: Record<Card['tone'], string> = {
  urgent: 'bg-destructive/12 text-destructive',
  action: 'bg-kpi-accent-soft text-kpi-accent',
  info: 'bg-kpi-accent-soft text-kpi-accent',
  neutral: 'bg-kpi-accent-soft text-kpi-accent'
}

type Attention = ReturnType<typeof useAttention>

export function QuickAccessGrid({
  area,
  attention
}: {
  area: AttentionArea
  attention: Attention
}) {
  const t = useTranslations('QuickAccess')
  const tIndex = useTranslations(`PageIndex.${area}`)
  const cards = buildQuickAccess(
    attention.counts,
    attention.totals,
    attention.ctx
  )
  const pages = PAGE_INDEX[area]
  const support = pages.filter((page) => page.group === 'support')

  return (
    <div className="flex flex-col gap-5">
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {cards.map((card) => {
          const page = pages.find((p) => p.id === card.id)
          if (!page) return null
          return (
            <li key={card.id} className="flex">
              <QuickAccessCard
                area={area}
                card={card}
                href={page.href}
                icon={page.icon}
                title={tIndex(`${card.id}.title`)}
              />
            </li>
          )
        })}
      </ul>
      <section aria-labelledby="quick-access-more">
        <h2
          id="quick-access-more"
          className="text-muted-foreground mb-2 px-1 text-[11px] font-semibold tracking-wide uppercase"
        >
          {t('more')}
        </h2>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {support.map((page) => (
            <li key={page.id}>
              <Link
                href={page.href as '/home'}
                className="bg-card hover:bg-muted/50 focus-visible:ring-ring/50 flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2 transition-colors outline-none focus-visible:ring-[3px]"
              >
                <page.icon className="text-muted-foreground size-4 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">
                    {tIndex(`${page.id}.title`)}
                  </span>
                  <span className="text-muted-foreground block truncate text-xs">
                    {t(`blurbs.${area}.${page.id}`)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function QuickAccessCard({
  area,
  card,
  href,
  icon: Icon,
  title
}: {
  area: AttentionArea
  card: Card
  href: string
  icon: React.ComponentType<{ className?: string }>
  title: string
}) {
  const t = useTranslations('QuickAccess')
  const f = useFormatters()
  const metric = card.metric
  const highlighted = card.tone === 'urgent' || card.tone === 'action'

  return (
    <Link
      href={href as '/home'}
      aria-label={t('open', { page: title })}
      data-tone={card.tone}
      className={cn(
        'group bg-kpi text-kpi-foreground focus-visible:ring-ring/50 relative flex w-full gap-3 rounded-2xl border p-3.5 transition-[border-color,box-shadow,transform] outline-none hover:shadow-md focus-visible:ring-[3px] motion-safe:hover:-translate-y-0.5 sm:min-h-44 sm:flex-col sm:p-4',
        CARD_TONE[card.tone],
        highlighted && 'shadow-sm'
      )}
    >
      <div className="flex shrink-0 items-start justify-between sm:w-full">
        <span
          className={cn(
            'flex size-10 items-center justify-center rounded-xl',
            ICON_TONE[card.tone]
          )}
        >
          <Icon className="size-5" />
        </span>
        <ArrowUpRight className="text-kpi-muted hidden size-4 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 sm:block" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{title}</p>
          <p className="text-kpi-muted line-clamp-2 text-xs">
            {t(`blurbs.${area}.${card.id}`)}
          </p>
        </div>

        <div className="mt-auto flex flex-col gap-2">
          {metric && (
            <div className="flex items-baseline gap-1.5">
              {metric.value === undefined ? (
                <Skeleton className="h-7 w-12" />
              ) : (
                <span className="text-2xl leading-none font-semibold tracking-tight tabular-nums">
                  {f.number(metric.value)}
                </span>
              )}
              {metric.value !== undefined && (
                <span className="text-kpi-muted text-xs">
                  {t(`metrics.${metric.key}`, { count: metric.value })}
                </span>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            {card.signals.map((signal) => (
              <AttentionChip key={signal.key} signal={signal} />
            ))}
            {card.signals.length === 0 &&
              TRACKED.has(card.id) &&
              metric?.value !== undefined && (
                <span className="text-kpi-positive inline-flex items-center gap-1 text-xs font-medium">
                  <CircleCheck className="size-3.5" />
                  {t('allClear')}
                </span>
              )}
            {card.extras.map((signal) => (
              <AttentionChip key={signal.key} signal={signal} />
            ))}
          </div>
        </div>
      </div>
    </Link>
  )
}
