'use client'

import type { ComponentProps, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useFormLayout } from './use-form-layout'

type FormSectionProps = {
  title?: ReactNode
  description?: ReactNode
  icon?: LucideIcon
  /** Erro da seção inteira (ex.: validação que não pertence a um campo). */
  error?: ReactNode
  /** Ação à direita do título (ex.: "Novo cliente"). */
  action?: ReactNode
  children: ReactNode
  className?: string
  id?: string
}

/** Bloco de campos com título. Use `FormSectionDivider` entre seções. */
export function FormSection({
  title,
  description,
  icon: Icon,
  error,
  action,
  children,
  className,
  id
}: FormSectionProps) {
  const headingId = id ? `${id}-heading` : undefined
  return (
    <section
      id={id}
      aria-labelledby={title ? headingId : undefined}
      data-slot="form-section"
      className={cn('flex flex-col gap-5', className)}
    >
      {(title || action) && (
        <header className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            {Icon && (
              <span className="bg-primary/10 text-primary mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg">
                <Icon className="size-4" aria-hidden />
              </span>
            )}
            <div className="min-w-0">
              {title && (
                <h3
                  id={headingId}
                  className="text-foreground text-[0.95rem] leading-7 font-semibold tracking-tight"
                >
                  {title}
                </h3>
              )}
              {description && (
                <p className="text-muted-foreground text-sm leading-snug">
                  {description}
                </p>
              )}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      {error && (
        <p
          role="alert"
          className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-3 py-2 text-sm"
        >
          {error}
        </p>
      )}
      {children}
    </section>
  )
}

/** Divisor tracejado entre seções (mesma linguagem do resto do app). */
export function FormSectionDivider({ className }: { className?: string }) {
  return (
    <div
      role="presentation"
      className={cn('divider-dashed my-1 w-full', className)}
    />
  )
}

/**
 * Par de campos curtos lado a lado (ex.: cidade/UF, parcelas/intervalo).
 * Vira uma coluna no mobile, no modo passo a passo e quando o painel é
 * estreito (container query).
 */
export function FormRow({ className, ...props }: ComponentProps<'div'>) {
  const { columns } = useFormLayout()
  return (
    <div
      data-slot="form-row"
      data-columns={columns}
      className={cn(
        'grid grid-cols-1 items-start gap-x-4 gap-y-5',
        columns === 2 && '@md/form:grid-cols-2',
        className
      )}
      {...props}
    />
  )
}
