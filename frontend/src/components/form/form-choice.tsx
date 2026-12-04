'use client'

import type { KeyboardEvent, ReactNode, Ref } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Check } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'

export type ChoiceOption<V extends string> = {
  value: V
  label: string
  icon?: LucideIcon
}

type FormChoiceGroupProps<V extends string> = {
  value: V
  onChange: (value: V) => void
  options: ChoiceOption<V>[]
  id?: string
  ref?: Ref<HTMLDivElement>
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  className?: string
}

/**
 * Escolha única entre poucas opções, como "chips" (forma de pagamento).
 * Teclado: setas movem e escolhem, como num radio nativo.
 */
export function FormChoiceGroup<V extends string>({
  value,
  onChange,
  options,
  className,
  ref,
  ...aria
}: FormChoiceGroupProps<V>) {
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']
    if (!keys.includes(event.key)) return
    event.preventDefault()
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1
    const current = options.findIndex((o) => o.value === value)
    const next = options[(current + step + options.length) % options.length]
    onChange(next.value)
    const buttons =
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role=radio]')
    buttons[options.indexOf(next)]?.focus()
  }

  return (
    <div
      ref={ref}
      role="radiogroup"
      tabIndex={-1}
      onKeyDown={move}
      className={cn(
        'grid grid-cols-2 gap-2 outline-none @sm/form:grid-cols-3 @lg/form:grid-cols-5',
        className
      )}
      {...aria}
    >
      {options.map(({ value: optionValue, label, icon: Icon }) => {
        const checked = optionValue === value
        return (
          <button
            key={optionValue}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(optionValue)}
            className={cn(
              'border-input bg-background text-foreground hover:bg-muted/50 dark:bg-input/30 relative flex h-11 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium shadow-xs transition-colors outline-none md:h-9',
              'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3',
              checked &&
                'border-primary bg-primary/8 text-primary dark:bg-primary/15 dark:text-foreground ring-primary/20 ring-1'
            )}
          >
            {Icon && <Icon className="size-4" aria-hidden />}
            <span className="truncate">{label}</span>
            {checked && (
              <Check
                className="text-primary absolute top-1 right-1 size-3"
                aria-hidden
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

type FormCheckboxCardProps = {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  label: ReactNode
  description?: ReactNode
  id?: string
  disabled?: boolean
  className?: string
}

/** Checkbox em linha clicável inteira (alvo de toque grande). */
export function FormCheckboxCard({
  checked,
  onCheckedChange,
  label,
  description,
  id,
  disabled,
  className
}: FormCheckboxCardProps) {
  return (
    <label
      className={cn(
        'border-input hover:bg-muted/40 dark:bg-input/20 flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors',
        checked && 'border-primary/40 bg-primary/5 dark:bg-primary/10',
        disabled && 'cursor-not-allowed opacity-50',
        className
      )}
    >
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        {description && (
          <span className="text-muted-foreground block text-xs leading-snug">
            {description}
          </span>
        )}
      </span>
    </label>
  )
}
