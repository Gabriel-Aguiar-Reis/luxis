import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type FormSummaryProps = {
  items: { label: ReactNode; value: ReactNode }[]
  className?: string
}

/** Pares rótulo/valor para o passo de revisão (`section.summary`). */
export function FormSummary({ items, className }: FormSummaryProps) {
  return (
    <dl className={cn('flex flex-col gap-1.5', className)}>
      {items.map((item, index) => (
        <div key={index} className="flex items-baseline justify-between gap-3">
          <dt className="text-muted-foreground shrink-0 text-sm">
            {item.label}
          </dt>
          <dd className="min-w-0 text-right text-sm font-medium break-words">
            {item.value || <span className="text-muted-foreground">—</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}
