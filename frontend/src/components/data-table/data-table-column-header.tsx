'use client'

import type { RowData } from '@tanstack/react-table'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronsUpDown,
  EyeOff,
  Group,
  MoveHorizontal,
  Pin,
  PinOff,
  Ungroup,
  X
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  getColumnLabel,
  type DataTableHeader,
  type DataTableInstance
} from '@/components/data-table/features'

type Props<TData extends RowData> = {
  header: DataTableHeader<TData>
  table: DataTableInstance<TData>
}

export function moveColumn<TData extends RowData>(
  table: DataTableInstance<TData>,
  columnId: string,
  targetId: string
) {
  const order = table.getAllLeafColumns().map((c) => c.id)
  const current = table.state.columnOrder?.length
    ? [
        ...table.state.columnOrder,
        ...order.filter((id) => !table.state.columnOrder.includes(id))
      ]
    : order
  const from = current.indexOf(columnId)
  const to = current.indexOf(targetId)
  if (from < 0 || to < 0 || from === to) return
  const next = [...current]
  next.splice(from, 1)
  next.splice(to, 0, columnId)
  table.setColumnOrder(next)
}

function shiftColumn<TData extends RowData>(
  table: DataTableInstance<TData>,
  columnId: string,
  delta: -1 | 1
) {
  const visible = table.getVisibleLeafColumns().map((c) => c.id)
  const index = visible.indexOf(columnId)
  const target = visible[index + delta]
  if (target) moveColumn(table, columnId, target)
}

/** `aria-sort` do `<th>`: leitores de tela anunciam a ordenação da coluna. */
export function headerAriaSort<TData extends RowData>(
  column: DataTableHeader<TData>['column']
): 'ascending' | 'descending' | 'none' | undefined {
  if (!column.getCanSort()) return undefined
  const sorted = column.getIsSorted()
  return sorted === 'asc'
    ? 'ascending'
    : sorted === 'desc'
      ? 'descending'
      : 'none'
}

/**
 * Cabeçalho com ordenação no clique (Shift = multiordenação) e menu com
 * fixação, agrupamento, ordem e visibilidade da coluna.
 */
export function DataTableColumnHeader<TData extends RowData>({
  header,
  table
}: Props<TData>) {
  const t = useTranslations('DataTable')
  const column = header.column
  const label = getColumnLabel(column)
  const sorted = column.getIsSorted()
  const pinned = column.getIsPinned()
  const canSort = column.getCanSort()
  const align = column.columnDef.meta?.align

  const SortIcon =
    sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ChevronsUpDown
  const sortIndex =
    sorted && table.state.sorting.length > 1 ? column.getSortIndex() + 1 : null

  return (
    <div
      data-slot="column-header"
      className={cn(
        // Mouse (pointer-fine): o título ocupa todo o espaço; ordenar e menu
        // flutuam por cima, à direita, só no hover/foco do cabeçalho.
        // Toque (pointer-coarse): tudo em linha, como sempre foi.
        'relative flex min-w-0 items-center gap-0.5',
        align === 'end' && 'justify-end',
        align === 'center' && 'justify-center'
      )}
    >
      {/* Fundo dos botões flutuantes: cor do cabeçalho com degradê para o
          texto sumir suavemente embaixo deles. Vem antes no DOM para os
          botões (também absolutos) ficarem por cima. */}
      <span
        aria-hidden="true"
        data-slot="column-actions-backdrop"
        className={cn(
          'pointer-events-none absolute inset-y-[-6px] -right-1 hidden w-16 opacity-0 transition-opacity',
          'from-surface via-surface bg-linear-to-l from-40% via-70% to-transparent',
          'pointer-fine:block group-hover/th:opacity-100 group-has-[:focus-visible]/th:opacity-100 group-has-[[data-state=open]]/th:opacity-100'
        )}
      />
      <button
        type="button"
        disabled={!canSort}
        onClick={canSort ? column.getToggleSortingHandler() : undefined}
        title={canSort ? t('sortHint') : undefined}
        className={cn(
          'hover:text-foreground -mx-1 flex min-w-0 items-center gap-1 rounded px-1 py-0.5 text-left transition-colors outline-none disabled:cursor-default',
          // Anel de foco num ::after absoluto (contra o cabeçalho inteiro):
          // fica acima do fundo dos botões flutuantes em vez de cortado.
          'after:ring-ring/50 after:pointer-events-none after:absolute after:-inset-x-1 after:-inset-y-0.5 after:rounded focus-visible:after:ring-2',
          sorted && 'text-foreground'
        )}
      >
        <span data-slot="column-title" className="truncate">
          {label}
        </span>
        {canSort && (
          <span
            aria-hidden="true"
            data-slot="column-sort-icon"
            className={cn(
              'flex shrink-0 items-center gap-0.5 transition-opacity',
              sorted ? 'opacity-100' : 'opacity-0 group-hover/th:opacity-60',
              // Mouse: flutua à esquerda do botão de menu
              'pointer-fine:absolute pointer-fine:top-1/2 pointer-fine:right-7 pointer-fine:-translate-y-1/2 pointer-fine:opacity-0',
              sorted
                ? 'pointer-fine:group-hover/th:opacity-100 pointer-fine:group-has-[:focus-visible]/th:opacity-100'
                : 'pointer-fine:group-hover/th:opacity-60 pointer-fine:group-has-[:focus-visible]/th:opacity-60'
            )}
          >
            <SortIcon className="size-3.5" />
            {sortIndex && (
              <span className="text-muted-foreground text-[10px] tabular">
                {sortIndex}
              </span>
            )}
          </span>
        )}
      </button>
      {/* Mouse, coluna ordenada e sem hover: seta discreta no respiro à
          direita do cabeçalho (padding do <th>), sem tirar espaço do título */}
      {sorted && (
        <span
          aria-hidden="true"
          data-slot="column-sort-indicator"
          className={cn(
            'text-foreground pointer-events-none absolute top-1/2 -right-3 hidden -translate-y-1/2 items-center transition-opacity',
            'pointer-fine:flex group-hover/th:opacity-0 group-has-[:focus-visible]/th:opacity-0 group-has-[[data-state=open]]/th:opacity-0'
          )}
        >
          <SortIcon className="size-3" />
          {sortIndex && (
            <span className="text-muted-foreground -ml-px text-[9px] tabular">
              {sortIndex}
            </span>
          )}
        </span>
      )}
      {pinned && <Pin className="text-muted-foreground size-3 shrink-0" />}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={t('columnMenu', { name: label })}
            className={cn(
              'hover:bg-muted data-[state=open]:bg-muted text-muted-foreground ml-auto flex size-6 shrink-0 items-center justify-center rounded opacity-0 transition-opacity outline-none group-hover/th:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100',
              'focus-visible:ring-ring/50 focus-visible:ring-2',
              'pointer-fine:absolute pointer-fine:top-1/2 pointer-fine:right-0 pointer-fine:-translate-y-1/2 pointer-fine:group-has-[:focus-visible]/th:opacity-100'
            )}
          >
            <ChevronsUpDown className="size-3.5 rotate-90" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {canSort && (
            <>
              <DropdownMenuItem onSelect={() => column.toggleSorting(false)}>
                <ArrowUp /> {t('sortAsc')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => column.toggleSorting(true)}>
                <ArrowDown /> {t('sortDesc')}
              </DropdownMenuItem>
              {sorted && (
                <DropdownMenuItem onSelect={() => column.clearSorting()}>
                  <X /> {t('clearSort')}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
            </>
          )}
          {column.getCanPin() && (
            <>
              {pinned !== 'start' && (
                <DropdownMenuItem onSelect={() => column.pin('start')}>
                  <Pin /> {t('pinStart')}
                </DropdownMenuItem>
              )}
              {pinned !== 'end' && (
                <DropdownMenuItem onSelect={() => column.pin('end')}>
                  <Pin className="rotate-90" /> {t('pinEnd')}
                </DropdownMenuItem>
              )}
              {pinned && (
                <DropdownMenuItem onSelect={() => column.pin(false)}>
                  <PinOff /> {t('unpin')}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
            </>
          )}
          {column.getCanGroup() && (
            <DropdownMenuItem onSelect={() => column.toggleGrouping()}>
              {column.getIsGrouped() ? <Ungroup /> : <Group />}
              {column.getIsGrouped() ? t('ungroup') : t('groupBy')}
            </DropdownMenuItem>
          )}
          {!pinned && (
            <>
              <DropdownMenuItem
                onSelect={() => shiftColumn(table, column.id, -1)}
              >
                <ArrowLeft /> {t('moveLeft')}
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => shiftColumn(table, column.id, 1)}
              >
                <ArrowRight /> {t('moveRight')}
              </DropdownMenuItem>
            </>
          )}
          {column.getCanResize() && (
            <DropdownMenuItem onSelect={() => column.resetSize()}>
              <MoveHorizontal /> {t('resetSize')}
            </DropdownMenuItem>
          )}
          {column.getCanHide() && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => column.toggleVisibility(false)}>
                <EyeOff /> {t('hideColumn')}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
