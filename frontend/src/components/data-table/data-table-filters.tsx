'use client'

import { useMemo, useRef, useState } from 'react'
import type { RowData } from '@tanstack/react-table'
import { format, parseISO } from 'date-fns'
import { enUS, ptBR } from 'date-fns/locale'
import {
  CalendarRange,
  Check,
  CirclePlus,
  SlidersHorizontal,
  X
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator
} from '@/components/ui/command'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import {
  getColumnLabel,
  type DataTableColumn,
  type DateRangeFilterValue,
  type FacetOption
} from '@/components/data-table/features'

function FilterTrigger({
  active,
  icon: Icon = CirclePlus,
  label,
  children,
  ...props
}: React.ComponentProps<typeof Button> & {
  active: boolean
  icon?: React.ComponentType<{ className?: string }>
  label: string
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      className={cn(
        'h-8 shrink-0 gap-1.5 rounded-full border-dashed px-3 text-xs font-medium',
        active && 'border-solid border-primary/40 bg-primary/5'
      )}
      {...props}
    >
      <Icon className="size-3.5" />
      {label}
      {children}
    </Button>
  )
}

export function DataTableFacetedFilter<TData extends RowData>({
  column
}: {
  column: DataTableColumn<TData>
}) {
  const t = useTranslations('DataTable')
  const label = getColumnLabel(column)
  const config = column.columnDef.meta?.filter
  const facets = column.getFacetedUniqueValues()
  const selected = new Set((column.getFilterValue() as string[]) ?? [])

  const options: FacetOption[] = useMemo(() => {
    if (config?.variant === 'select' && config.options) return config.options
    return Array.from(facets.keys())
      .filter((value) => value != null && value !== '')
      .map((value) => ({ label: String(value), value: String(value) }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [config, facets])

  const toggle = (value: string) => {
    const next = new Set(selected)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    column.setFilterValue(next.size ? Array.from(next) : undefined)
  }

  // Com busca no servidor a lista muda a cada texto: guarda as opções já vistas
  // para os chips e as marcadas continuarem com nome.
  const onSearch = config?.variant === 'select' ? config.onSearch : undefined
  const seen = useRef(new Map<string, FacetOption>())
  for (const option of options) seen.current.set(option.value, option)
  const selectedOptions = [...selected]
    .map((value) => seen.current.get(value))
    .filter((o): o is FacetOption => !!o)
  const listed = onSearch
    ? [...selectedOptions, ...options.filter((o) => !selected.has(o.value))]
    : options

  return (
    <Popover>
      <PopoverTrigger asChild>
        <FilterTrigger active={selected.size > 0} label={label}>
          {selected.size > 0 && (
            <>
              <Separator orientation="vertical" className="mx-0.5 h-4" />
              {selected.size > 2 ? (
                <Badge variant="secondary" className="rounded-full px-1.5">
                  {t('selectedFilters', { count: selected.size })}
                </Badge>
              ) : (
                selectedOptions.map((option) => (
                  <Badge
                    key={option.value}
                    variant="secondary"
                    className="max-w-28 truncate rounded-full px-1.5"
                  >
                    {option.label}
                  </Badge>
                ))
              )}
            </>
          )}
        </FilterTrigger>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-0" align="start">
        <Command shouldFilter={!onSearch}>
          <CommandInput
            placeholder={t('searchOptions', { name: label })}
            onValueChange={onSearch}
          />
          <CommandList className="scrollbar-thin max-h-72">
            <CommandEmpty>{t('noOptions')}</CommandEmpty>
            <CommandGroup>
              {listed.map((option) => {
                const isSelected = selected.has(option.value)
                const count = facets.get(option.value) ?? 0
                return (
                  <CommandItem
                    key={option.value}
                    value={`${option.label} ${option.value}`}
                    onSelect={() => toggle(option.value)}
                  >
                    <span
                      className={cn(
                        'border-primary flex size-4 items-center justify-center rounded-[4px] border',
                        isSelected
                          ? 'bg-primary text-primary-foreground'
                          : 'opacity-50 [&_svg]:invisible'
                      )}
                    >
                      <Check className="size-3" />
                    </span>
                    {option.dotClassName && (
                      <span
                        className={cn(
                          'size-2 rounded-full',
                          option.dotClassName
                        )}
                      />
                    )}
                    {option.icon && (
                      <option.icon className="text-muted-foreground size-4" />
                    )}
                    <span className="truncate">{option.label}</span>
                    <span className="text-muted-foreground ml-auto font-mono text-xs tabular">
                      {count}
                    </span>
                  </CommandItem>
                )
              })}
            </CommandGroup>
            {selected.size > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem
                    onSelect={() => column.setFilterValue(undefined)}
                    className="justify-center text-center"
                  >
                    {t('clear')}
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export function DataTableRangeFilter<TData extends RowData>({
  column
}: {
  column: DataTableColumn<TData>
}) {
  const t = useTranslations('DataTable')
  const label = getColumnLabel(column)
  const config = column.columnDef.meta?.filter
  const formatValue =
    config?.variant === 'range' && config.format
      ? config.format
      : (value: number) => String(value)
  const [facetMin, facetMax] = column.getFacetedMinMaxValues() ?? [0, 0]
  const value = column.getFilterValue() as [number?, number?] | undefined
  const [min, setMin] = useState(value?.[0]?.toString() ?? '')
  const [max, setMax] = useState(value?.[1]?.toString() ?? '')
  const active = !!value && (value[0] != null || value[1] != null)

  const apply = () => {
    const nextMin = min === '' ? undefined : Number(min)
    const nextMax = max === '' ? undefined : Number(max)
    column.setFilterValue(
      nextMin == null && nextMax == null ? undefined : [nextMin, nextMax]
    )
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <FilterTrigger
          active={active}
          label={label}
          icon={active ? SlidersHorizontal : CirclePlus}
        >
          {active && (
            <>
              <Separator orientation="vertical" className="mx-0.5 h-4" />
              <Badge variant="secondary" className="rounded-full px-1.5">
                {value?.[0] != null ? formatValue(value[0]) : '…'} –{' '}
                {value?.[1] != null ? formatValue(value[1]) : '…'}
              </Badge>
            </>
          )}
        </FilterTrigger>
      </PopoverTrigger>
      <PopoverContent className="w-64 space-y-3" align="start">
        <p className="text-sm font-medium">{label}</p>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            apply()
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              inputMode="decimal"
              value={min}
              onChange={(e) => setMin(e.target.value)}
              placeholder={`${t('rangeMin')} ${formatValue(Number(facetMin ?? 0))}`}
              aria-label={t('rangeMin')}
            />
            <Input
              type="number"
              inputMode="decimal"
              value={max}
              onChange={(e) => setMax(e.target.value)}
              placeholder={`${t('rangeMax')} ${formatValue(Number(facetMax ?? 0))}`}
              aria-label={t('rangeMax')}
            />
          </div>
          <div className="flex justify-end gap-2">
            {active && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMin('')
                  setMax('')
                  column.setFilterValue(undefined)
                }}
              >
                {t('clear')}
              </Button>
            )}
            <Button type="submit" size="sm">
              {t('apply')}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}

export function DataTableDateFilter<TData extends RowData>({
  column
}: {
  column: DataTableColumn<TData>
}) {
  const locale = useLocale()
  const dateLocale = locale === 'en' ? enUS : ptBR
  const t = useTranslations('DataTable')
  const label = getColumnLabel(column)
  const value = column.getFilterValue() as DateRangeFilterValue | undefined
  const active = !!value && (!!value.from || !!value.to)
  const toDate = (iso?: string) => (iso ? parseISO(iso) : undefined)
  const toIso = (date?: Date) => (date ? format(date, 'yyyy-MM-dd') : undefined)
  const display = (iso?: string) =>
    iso ? format(parseISO(iso), 'dd MMM', { locale: dateLocale }) : '…'

  return (
    <Popover>
      <PopoverTrigger asChild>
        <FilterTrigger
          active={active}
          label={label}
          icon={active ? CalendarRange : CirclePlus}
        >
          {active && (
            <>
              <Separator orientation="vertical" className="mx-0.5 h-4" />
              <Badge variant="secondary" className="rounded-full px-1.5">
                {display(value?.from)} – {display(value?.to)}
              </Badge>
            </>
          )}
        </FilterTrigger>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          locale={dateLocale}
          numberOfMonths={1}
          selected={{ from: toDate(value?.from), to: toDate(value?.to) }}
          onSelect={(range) =>
            column.setFilterValue(
              range?.from || range?.to
                ? { from: toIso(range?.from), to: toIso(range?.to) }
                : undefined
            )
          }
        />
        {active && (
          <div className="border-t p-2">
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => column.setFilterValue(undefined)}
            >
              <X /> {t('clear')}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

export function DataTableColumnFilter<TData extends RowData>({
  column
}: {
  column: DataTableColumn<TData>
}) {
  const variant = column.columnDef.meta?.filter?.variant
  if (variant === 'range') return <DataTableRangeFilter column={column} />
  if (variant === 'date') return <DataTableDateFilter column={column} />
  return <DataTableFacetedFilter column={column} />
}
