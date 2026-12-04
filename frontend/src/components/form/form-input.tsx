'use client'

import type { ComponentProps, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Aparência comum de todo controle de formulário (input, gatilho de
 * combobox/data). 44px no mobile (alvo de toque) e 36px no desktop; fonte de
 * 16px no mobile para o iPhone não dar zoom.
 */
export const formControlClass =
  'h-11 w-full min-w-0 rounded-lg border border-input bg-background text-base shadow-xs transition-[color,box-shadow,border-color] outline-none md:h-9 md:text-sm dark:bg-input/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/60 dark:aria-invalid:ring-destructive/30 disabled:cursor-not-allowed disabled:opacity-50'

/** Gatilho tipo botão (combobox, data, seletor de peças). */
export const formTriggerClass = cn(
  formControlClass,
  'flex items-center gap-2 px-3 text-left font-normal hover:bg-muted/40 dark:hover:bg-input/50 aria-expanded:border-ring aria-expanded:ring-3 aria-expanded:ring-ring/30 [&_svg]:pointer-events-none [&_svg]:shrink-0'
)

type FormInputProps = Omit<ComponentProps<'input'>, 'prefix'> & {
  /** Ícone à esquerda (decorativo). */
  icon?: LucideIcon
  /** Texto fixo à esquerda, ex.: "R$", "+55". */
  prefix?: ReactNode
  /** Texto fixo à direita, ex.: "un", "dias". */
  suffix?: ReactNode
  /** Classe do contêiner (a caixa visível). */
  className?: string
  inputClassName?: string
}

/**
 * Input com ícone/prefixo/sufixo. `id`, `aria-*` e `ref` vão para o `<input>`,
 * então funciona direto dentro do `FormField`.
 */
export function FormInput({
  icon: Icon,
  prefix,
  suffix,
  className,
  inputClassName,
  ...props
}: FormInputProps) {
  const plain = !Icon && !prefix && !suffix
  if (plain) {
    return (
      <input
        data-slot="form-input"
        className={cn(
          formControlClass,
          'placeholder:text-muted-foreground px-3',
          className,
          inputClassName
        )}
        {...props}
      />
    )
  }
  return (
    <div
      data-slot="form-input"
      className={cn(
        formControlClass,
        'flex items-center gap-2 px-3',
        'has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50',
        'has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-3 has-[input[aria-invalid=true]]:ring-destructive/20',
        'has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50',
        className
      )}
    >
      {Icon && (
        <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden />
      )}
      {prefix && (
        <span className="text-muted-foreground shrink-0 text-sm select-none">
          {prefix}
        </span>
      )}
      <input
        className={cn(
          'placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent text-base outline-none md:text-sm',
          inputClassName
        )}
        {...props}
      />
      {suffix && (
        <span className="text-muted-foreground shrink-0 text-sm select-none">
          {suffix}
        </span>
      )}
    </div>
  )
}
