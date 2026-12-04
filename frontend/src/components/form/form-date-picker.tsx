'use client'

import { type Ref, useState } from 'react'
import { format } from 'date-fns'
import { enUS, ptBR } from 'date-fns/locale'
import { CalendarDays } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { Calendar } from '@/components/ui/calendar'
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { formTriggerClass } from './form-input'

type FormDatePickerProps = {
  /** Data em ISO (o formato que os formulários guardam). */
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  placeholder?: string
  disabled?: boolean
  /** Mostra seletores de mês/ano (datas distantes). */
  captionLayout?: 'label' | 'dropdown'
  id?: string
  name?: string
  ref?: Ref<HTMLButtonElement>
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  className?: string
}

export function FormDatePicker({
  value,
  onChange,
  onBlur,
  placeholder,
  disabled,
  captionLayout = 'label',
  className,
  ref,
  ...aria
}: FormDatePickerProps) {
  const locale = useLocale()
  const t = useTranslations('Forms')
  const [open, setOpen] = useState(false)
  const dateLocale = locale === 'en' ? enUS : ptBR
  const date = value ? new Date(value) : undefined
  const valid = date && !Number.isNaN(date.getTime())

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) onBlur?.()
      }}
    >
      <PopoverTrigger asChild>
        <button
          ref={ref}
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={cn(formTriggerClass, className)}
          {...aria}
          data-slot="form-date-picker"
        >
          <CalendarDays className="text-muted-foreground size-4" aria-hidden />
          <span
            className={cn(
              'min-w-0 flex-1 truncate',
              !valid && 'text-muted-foreground'
            )}
          >
            {valid
              ? format(date, 'PPP', { locale: dateLocale })
              : (placeholder ?? t('selectDate'))}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto overflow-hidden p-0" align="start">
        <Calendar
          mode="single"
          locale={dateLocale}
          selected={valid ? date : undefined}
          defaultMonth={valid ? date : undefined}
          captionLayout={captionLayout}
          onSelect={(next) => {
            onChange(next ? next.toISOString() : '')
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
