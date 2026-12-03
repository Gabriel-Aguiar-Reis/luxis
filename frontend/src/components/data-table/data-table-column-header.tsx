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

  return (
    <div
      className={cn(
        'flex min-w-0 items-center gap-0.5',
        align === 'end' && 'justify-end',
        align === 'center' && 'justify-center'
      )}
    >
      <button
        type="button"
        disabled={!canSort}
        onClick={canSort ? column.getToggleSortingHandler() : undefined}
        title={canSort ? t('sortHint') : undefined}
        className={cn(
          'hover:text-foreground -mx-1 flex min-w-0 items-center gap-1 rounded px-1 py-0.5 text-left transition-colors disabled:cursor-default',
          sorted && 'text-foreground'
        )}
      >
        <span className="truncate">{label}</span>
        {canSort && (
          <SortIcon
            className={cn(
              'size-3.5 shrink-0 transition-opacity',
              sorted ? 'opacity-100' : 'opacity-0 group-hover/th:opacity-60'
            )}
          />
        )}
        {sorted && table.state.sorting.length > 1 && (
          <span className="text-muted-foreground text-[10px] tabular">
            {column.getSortIndex() + 1}
          </span>
        )}
      </button>
      {pinned && <Pin className="text-muted-foreground size-3 shrink-0" />}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={t('columnMenu', { name: label })}
            className="hover:bg-muted data-[state=open]:bg-muted text-muted-foreground ml-auto flex size-6 shrink-0 items-center justify-center rounded opacity-0 transition-opacity group-hover/th:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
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
