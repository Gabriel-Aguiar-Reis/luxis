'use client'

import { useTranslations } from 'next-intl'
import type {
  AttentionSignal,
  AttentionTone
} from '@/components/dashboard/attention'
import { cn } from '@/lib/utils'

/** Cores semânticas dentro do tema (mesmas dos selos de status das tabelas). */
export const TONE_PILL: Record<AttentionTone, string> = {
  urgent: 'bg-destructive text-white',
  action: 'bg-badge-6 text-badge-text-6',
  info: 'bg-badge-3 text-badge-text-3',
  neutral: 'bg-muted text-muted-foreground'
}

export const TONE_DOT: Record<AttentionTone, string> = {
  urgent: 'bg-destructive',
  action: 'bg-badge-text-6',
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
