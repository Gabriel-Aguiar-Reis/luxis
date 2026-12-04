'use client'

import { Fragment } from 'react'
import { Check, type LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'

export type StepperStep = {
  id: string
  label: string
  icon?: LucideIcon
}

type FormStepperProps = {
  steps: StepperStep[]
  current: number
  /** Passos já alcançados (podem ser clicados). */
  reached: number
  onStepClick?: (index: number) => void
  className?: string
}

/**
 * Indicador de passos: ícone + conector + rótulo. Passo atual destacado,
 * concluídos com check; os já visitados são clicáveis.
 */
export function FormStepper({
  steps,
  current,
  reached,
  onStepClick,
  className
}: FormStepperProps) {
  const t = useTranslations('Forms')
  return (
    <nav aria-label={t('steps')} className={cn('w-full', className)}>
      <p className="sr-only" aria-live="polite">
        {t('stepOf', {
          current: current + 1,
          total: steps.length,
          label: steps[current]?.label ?? ''
        })}
      </p>
      <ol className="flex w-full items-start">
        {steps.map((step, index) => {
          const done = index < current
          const active = index === current
          const clickable = !!onStepClick && index <= reached && !active
          const Icon = done ? Check : step.icon
          return (
            <Fragment key={step.id}>
              {index > 0 && (
                <li
                  aria-hidden
                  className={cn(
                    'mt-[1.05rem] h-0.5 min-w-3 flex-1 rounded-full transition-colors',
                    index <= current ? 'bg-primary' : 'bg-border'
                  )}
                />
              )}
              <li className="flex shrink-0 flex-col items-center">
                <button
                  type="button"
                  disabled={!clickable}
                  aria-current={active ? 'step' : undefined}
                  onClick={() => clickable && onStepClick?.(index)}
                  className={cn(
                    'group flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-lg px-1 outline-none disabled:cursor-default',
                    'focus-visible:ring-ring/50 focus-visible:ring-3'
                  )}
                >
                  <span
                    className={cn(
                      'flex size-9 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors',
                      active &&
                        'border-primary bg-primary text-primary-foreground shadow-primary/30 shadow-md',
                      done && 'border-primary bg-primary/10 text-primary',
                      !active &&
                        !done &&
                        'border-border bg-background text-muted-foreground',
                      clickable && 'group-hover:border-primary/70'
                    )}
                  >
                    {Icon ? <Icon className="size-4" aria-hidden /> : index + 1}
                  </span>
                  <span
                    className={cn(
                      'max-w-20 truncate text-xs leading-tight',
                      active
                        ? 'text-foreground font-semibold'
                        : done
                          ? 'text-primary font-medium'
                          : 'text-muted-foreground'
                    )}
                  >
                    {step.label}
                  </span>
                </button>
              </li>
            </Fragment>
          )
        })}
      </ol>
    </nav>
  )
}
