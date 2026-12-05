'use client'

import { useTranslations } from 'next-intl'
import { type LeadStatus, leadStatusClass } from '@/lib/leads'
import { cn } from '@/lib/utils'

/** Chip de status do lead (Novo, Contatado, Vendido, Perdido, Expirado). */
export function LeadStatusChip({
  status,
  className
}: {
  status: LeadStatus
  className?: string
}) {
  const t = useTranslations('Leads.statuses')
  return (
    <span
      data-status={status}
      className={cn(
        'rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        leadStatusClass[status],
        className
      )}
    >
      {t(status)}
    </span>
  )
}
