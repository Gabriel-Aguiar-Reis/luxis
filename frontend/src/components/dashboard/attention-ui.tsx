'use client'

import { useTranslations } from 'next-intl'
import type {
  AttentionSignal,
  AttentionTone
} from '@/components/dashboard/attention'
import { cn } from '@/lib/utils'

/** Cores semânticas dentro do tema: vermelho = atrasado, cor da marca = pendência, azul = aviso. */
export const TONE_PILL: Record<AttentionTone, string> = {
  urgent: 'bg-destructive text-white',
  action:
    'bg-primary/12 text-primary dark:bg-kpi-accent-soft dark:text-kpi-accent-foreground',
  info: 'bg-badge-3 text-badge-text-3',
  neutral: 'bg-muted text-muted-foreground'
}

export const TONE_DOT: Record<AttentionTone, string> = {
  urgent: 'bg-destructive',
  action: 'bg-primary dark:bg-kpi-accent',
  info: 'bg-badge-text-3',
  neutral: 'bg-muted-foreground'
}

/** Número compacto com o texto completo para leitores de tela e tooltip. */
export function AttentionPill({
  signal,
  className
}: {
  signal: AttentionSignal
  className?: string
}) {
  const t = useTranslations('Attention.signals')
  const label = t(signal.key, { count: signal.value })
  return (
    <span
      title={label}
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] leading-none font-semibold tabular-nums',
        TONE_PILL[signal.tone],
        className
      )}
    >
      <span aria-hidden>{signal.value > 99 ? '99+' : signal.value}</span>
      <span className="sr-only">{label}</span>
    </span>
  )
}

/** Sinal com o texto ao lado (cards do acesso rápido). */
export function AttentionChip({ signal }: { signal: AttentionSignal }) {
  const t = useTranslations('Attention.signals')
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium',
        TONE_PILL[signal.tone]
      )}
    >
      {t(signal.key, { count: signal.value })}
    </span>
  )
}

/** Até dois contadores ao lado do nome da tela, do mais urgente para o menos. */
export function SidebarSignals({ signals }: { signals?: AttentionSignal[] }) {
  if (!signals?.length) return null
  return (
    <span className="ml-2 flex shrink-0 items-center gap-1">
      {signals.slice(0, 2).map((signal) => (
        <AttentionPill key={signal.key} signal={signal} />
      ))}
    </span>
  )
}
