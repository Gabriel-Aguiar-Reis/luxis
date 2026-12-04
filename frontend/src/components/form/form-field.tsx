'use client'

import type { ReactElement, ReactNode } from 'react'
import { useId } from 'react'
import type { ControllerProps, FieldPath, FieldValues } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import {
  FormControl,
  FormDescription,
  FormField as RhfFormField,
  FormItem,
  FormLabel,
  FormMessage
} from '@/components/ui/form'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel
} from '@/components/ui/field'
import { cn } from '@/lib/utils'

function RequiredMark() {
  const t = useTranslations('Forms')
  return (
    <>
      <span aria-hidden className="text-destructive">
        *
      </span>
      <span className="sr-only">({t('required')})</span>
    </>
  )
}

function OptionalMark() {
  const t = useTranslations('Forms')
  return (
    <span className="text-muted-foreground text-xs font-normal">
      {t('optional')}
    </span>
  )
}

const labelClass =
  'text-foreground mb-0 inline-flex items-center gap-1 text-sm font-medium leading-snug'

type FieldMeta = {
  label?: ReactNode
  /** Texto de ajuda abaixo do campo (some quando há erro? não: fica). */
  hint?: ReactNode
  required?: boolean
  optional?: boolean
  /** Ação ao lado do rótulo (ex.: link "Novo"). */
  labelAction?: ReactNode
  className?: string
}

type FormFieldProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>
> = FieldMeta &
  Omit<ControllerProps<TFieldValues, TName>, 'render'> & {
    /**
     * Devolve UM elemento focável (ou um componente da fundação, que repassa
     * `id`/`aria-*`/`ref` ao elemento interno). Ele recebe `id`,
     * `aria-invalid` e `aria-describedby` automaticamente.
     */
    render: ControllerProps<TFieldValues, TName>['render']
  }

/**
 * Campo ligado ao react-hook-form: rótulo, marca de obrigatório, ajuda e
 * erro (mensagem vinda do zod, já traduzida no schema).
 */
export function FormField<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>
>({
  label,
  hint,
  required,
  optional,
  labelAction,
  className,
  render,
  ...controller
}: FormFieldProps<TFieldValues, TName>) {
  return (
    <RhfFormField
      {...controller}
      render={(props) => (
        <FormItem
          data-slot="form-field"
          className={cn('flex min-w-0 flex-col gap-1.5', className)}
        >
          {(label || labelAction) && (
            <div className="flex min-h-5 items-center justify-between gap-2">
              {label && (
                <FormLabel className={labelClass}>
                  {label}
                  {required && <RequiredMark />}
                  {optional && <OptionalMark />}
                </FormLabel>
              )}
              {labelAction}
            </div>
          )}
          <FormControl>{render(props) as ReactElement}</FormControl>
          {hint && (
            <FormDescription className="text-xs leading-snug">
              {hint}
            </FormDescription>
          )}
          <FormMessage className="text-[0.8rem] leading-snug" />
        </FormItem>
      )}
    />
  )
}

type FormFieldLayoutProps = FieldMeta & {
  error?: ReactNode
  children: (ids: {
    id: string
    'aria-invalid': boolean
    'aria-describedby': string | undefined
  }) => ReactNode
}

/**
 * Mesma aparência do `FormField`, para estado que não está no
 * react-hook-form (ex.: um filtro, um passo intermediário).
 */
export function FormFieldLayout({
  label,
  hint,
  required,
  optional,
  labelAction,
  className,
  error,
  children
}: FormFieldLayoutProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined
  return (
    <Field
      data-slot="form-field"
      data-invalid={!!error}
      className={cn('min-w-0 gap-1.5', className)}
    >
      {(label || labelAction) && (
        <div className="flex min-h-5 items-center justify-between gap-2">
          {label && (
            <FieldLabel htmlFor={id} className={cn(labelClass, 'w-auto')}>
              {label}
              {required && <RequiredMark />}
              {optional && <OptionalMark />}
            </FieldLabel>
          )}
          {labelAction}
        </div>
      )}
      {children({
        id,
        'aria-invalid': !!error,
        'aria-describedby': describedBy
      })}
      {hint && (
        <FieldDescription id={hintId} className="text-xs leading-snug">
          {hint}
        </FieldDescription>
      )}
      {error && (
        <FieldError id={errorId} className="text-[0.8rem] leading-snug">
          {error}
        </FieldError>
      )}
    </Field>
  )
}
