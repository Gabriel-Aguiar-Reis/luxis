'use client'

import { useMemo } from 'react'
import { format, formatDistanceToNowStrict, parseISO } from 'date-fns'
import { enUS, ptBR } from 'date-fns/locale'
import { useLocale } from 'next-intl'

/** Formatadores de moeda/número/data conforme o idioma atual. */
export function useFormatters() {
  const locale = useLocale()
  return useMemo(() => {
    const intlLocale = locale === 'en' ? 'en-US' : 'pt-BR'
    const dateLocale = locale === 'en' ? enUS : ptBR
    const currencyFmt = new Intl.NumberFormat(intlLocale, {
      style: 'currency',
      currency: 'BRL'
    })
    const compactFmt = new Intl.NumberFormat(intlLocale, {
      style: 'currency',
      currency: 'BRL',
      notation: 'compact',
      maximumFractionDigits: 1
    })
    const numberFmt = new Intl.NumberFormat(intlLocale)
    const amountFmt = new Intl.NumberFormat(intlLocale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
    const toDate = (value: string | Date) =>
      typeof value === 'string' ? parseISO(value) : value
    const safe =
      (fn: (d: Date) => string) => (value?: string | Date | null) => {
        if (!value) return '—'
        const date = toDate(value)
        return Number.isNaN(date.getTime()) ? '—' : fn(date)
      }
    return {
      locale: intlLocale,
      dateLocale,
      currency: (value: unknown) => currencyFmt.format(Number(value) || 0),
      currencyCompact: (value: unknown) =>
        compactFmt.format(Number(value) || 0),
      /** Valor sem símbolo (o símbolo vai separado, ex.: no total do detalhe). */
      amount: (value: unknown) => amountFmt.format(Number(value) || 0),
      number: (value: unknown) => numberFmt.format(Number(value) || 0),
      date: safe((d) => format(d, 'P', { locale: dateLocale })),
      dateShort: safe((d) => format(d, 'dd MMM', { locale: dateLocale })),
      dateTime: safe((d) => format(d, 'P p', { locale: dateLocale })),
      relative: safe((d) =>
        formatDistanceToNowStrict(d, { locale: dateLocale, addSuffix: true })
      )
    }
  }, [locale])
}
