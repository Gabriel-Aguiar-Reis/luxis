'use client'

import type { RowData } from '@tanstack/react-table'
import type { LucideIcon } from 'lucide-react'
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  ClipboardCopy,
  Columns3,
  Copy,
  EyeOff,
  FileSpreadsheet,
  Filter,
  Group,
  PanelRightOpen,
  Pin,
  PinOff,
  Square,
  SquareX,
  Ungroup
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger
} from '@/components/ui/context-menu'
import {
  getColumnLabel,
  type DataTableInstance,
  type DataTableRow
} from '@/components/data-table/features'
import { formatCellText } from '@/components/data-table/data-table-export'

export type DataTableAction = {
  id: string
  label: string
  icon?: LucideIcon
  onSelect: () => void
  disabled?: boolean
  destructive?: boolean
  shortcut?: string
  /** Desenha um separador antes do item. */
  separator?: boolean
  /** Destaque como ação principal no painel de detalhes. */
  primary?: boolean
}

export type ContextTarget = { rowId?: string; columnId?: string }

type Props<TData extends RowData> = {
  table: DataTableInstance<TData>
  target: ContextTarget
  rowActions?: (row: TData) => DataTableAction[]
  canOpenDetail: boolean
  onOpenDetail: (row: DataTableRow<TData>) => void
  onCopy: (text: string) => void
  onCopyRows: (rows: DataTableRow<TData>[]) => void
  onCopyCells: () => void
  onExport: (rows: DataTableRow<TData>[]) => void
}

const mod =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
    ? '⌘'
    : 'Ctrl+'

export function DataTableContextMenu<TData extends RowData>({
  table,
  target,
  rowActions,
  canOpenDetail,
  onOpenDetail,
  onCopy,
  onCopyRows,
  onCopyCells,
  onExport
}: Props<TData>) {
  const t = useTranslations('DataTable')
  const row = target.rowId ? table.getRow(target.rowId, true) : undefined
  const column = target.columnId ? table.getColumn(target.columnId) : undefined
  const selectedRows = table.getSelectedRowModel().rows
  const selectedCells = table.getSelectedCellCount()
  const isGroupRow = row?.getIsGrouped()
  const actions = row && !isGroupRow ? (rowActions?.(row.original) ?? []) : []
  const cellText =
    row && column && !isGroupRow ? formatCellText(row, column) : ''
  const canFilterByValue =
    !!column &&
    !!row &&
    !isGroupRow &&
    column.columnDef.meta?.filter?.variant === 'select' &&
    row.getValue(column.id) != null

  return (
    <ContextMenuContent className="w-64">
      {row && !isGroupRow && (
        <>
          {canOpenDetail && (
            <ContextMenuItem onSelect={() => onOpenDetail(row)}>
              <PanelRightOpen />
              {t('openDetails')}
              <ContextMenuShortcut>↵</ContextMenuShortcut>
            </ContextMenuItem>
          )}
          {actions.map((action) => (
            <ActionItem key={action.id} action={action} />
          ))}
          {(canOpenDetail || actions.length > 0) && <ContextMenuSeparator />}
          {column && cellText && (
            <ContextMenuItem onSelect={() => onCopy(cellText)}>
              <Copy />
              {t('copyCell')}
              <ContextMenuShortcut>{mod}C</ContextMenuShortcut>
            </ContextMenuItem>
          )}
          <ContextMenuItem onSelect={() => onCopyRows([row])}>
            <ClipboardCopy />
            {t('copyRow')}
          </ContextMenuItem>
          {selectedCells > 1 && (
            <ContextMenuItem onSelect={onCopyCells}>
              <ClipboardCopy />
              {t('copyCells', { count: selectedCells })}
            </ContextMenuItem>
          )}
          {canFilterByValue && column && (
            <ContextMenuItem
              onSelect={() =>
                column.setFilterValue([String(row.getValue(column.id))])
              }
            >
              <Filter />
              <span className="truncate">
                {t('filterByValue', { value: cellText })}
              </span>
            </ContextMenuItem>
          )}
          <ContextMenuSeparator />
          {row.getCanSelect() && (
            <ContextMenuItem onSelect={() => row.toggleSelected()}>
              {row.getIsSelected() ? <SquareX /> : <CheckSquare />}
              {row.getIsSelected() ? t('deselectRow') : t('selectRow')}
              <ContextMenuShortcut>␣</ContextMenuShortcut>
            </ContextMenuItem>
          )}
          {row.getCanPin() &&
            (row.getIsPinned() ? (
              <ContextMenuItem onSelect={() => row.pin(false)}>
                <PinOff />
                {t('unpinRow')}
              </ContextMenuItem>
            ) : (
              <>
                <ContextMenuItem onSelect={() => row.pin('top')}>
                  <Pin />
                  {t('pinRowTop')}
                </ContextMenuItem>
                <ContextMenuItem onSelect={() => row.pin('bottom')}>
                  <Pin className="rotate-180" />
                  {t('pinRowBottom')}
                </ContextMenuItem>
              </>
            ))}
          <ContextMenuSeparator />
        </>
      )}
      {!row && (
        <ContextMenuLabel className="text-muted-foreground text-xs font-normal">
          {t('rowsTotal', { count: table.getFilteredRowModel().rows.length })}
        </ContextMenuLabel>
      )}
      <ContextMenuItem onSelect={() => table.toggleAllRowsSelected(true)}>
        <CheckSquare />
        {t('selectAll')}
        <ContextMenuShortcut>{mod}A</ContextMenuShortcut>
      </ContextMenuItem>
      {selectedRows.length > 0 && (
        <ContextMenuItem
          onSelect={() =>
            table.toggleAllRowsSelected(false, { deselectAll: true })
          }
        >
          <Square />
          {t('clearSelection')}
        </ContextMenuItem>
      )}
      {column && (
        <>
          <ContextMenuSeparator />
          <ContextMenuSub>
            <ContextMenuSubTrigger>
              <Columns3 />
              <span className="truncate">
                {t('columnMenu', { name: getColumnLabel(column) })}
              </span>
            </ContextMenuSubTrigger>
            <ContextMenuSubContent className="w-52">
              {column.getCanSort() && (
                <>
                  <ContextMenuItem onSelect={() => column.toggleSorting(false)}>
                    <ArrowUp /> {t('sortAsc')}
                  </ContextMenuItem>
                  <ContextMenuItem onSelect={() => column.toggleSorting(true)}>
                    <ArrowDown /> {t('sortDesc')}
                  </ContextMenuItem>
                </>
              )}
              {column.getCanGroup() && (
                <ContextMenuItem onSelect={() => column.toggleGrouping()}>
                  {column.getIsGrouped() ? <Ungroup /> : <Group />}
                  {column.getIsGrouped() ? t('ungroup') : t('groupBy')}
                </ContextMenuItem>
              )}
              {column.getCanPin() && (
                <ContextMenuItem
                  onSelect={() =>
                    column.pin(column.getIsPinned() ? false : 'start')
                  }
                >
                  {column.getIsPinned() ? <PinOff /> : <Pin />}
                  {column.getIsPinned() ? t('unpin') : t('pinStart')}
                </ContextMenuItem>
              )}
              {column.getCanHide() && (
                <ContextMenuItem
                  onSelect={() => column.toggleVisibility(false)}
                >
                  <EyeOff /> {t('hideColumn')}
                </ContextMenuItem>
              )}
            </ContextMenuSubContent>
          </ContextMenuSub>
        </>
      )}
      <ContextMenuSub>
        <ContextMenuSubTrigger>
          <FileSpreadsheet />
          {t('export')}
        </ContextMenuSubTrigger>
        <ContextMenuSubContent className="w-56">
          {row && !isGroupRow && (
            <ContextMenuItem onSelect={() => onExport([row])}>
              {t('exportRow')}
            </ContextMenuItem>
          )}
          <ContextMenuItem
            disabled={selectedRows.length === 0}
            onSelect={() => onExport(selectedRows)}
          >
            {t('exportSelection', { count: selectedRows.length })}
          </ContextMenuItem>
          <ContextMenuItem
            onSelect={() => onExport(table.getPrePaginatedRowModel().rows)}
          >
            {t('exportAll', {
              count: table.getFilteredRowModel().rows.length
            })}
          </ContextMenuItem>
        </ContextMenuSubContent>
      </ContextMenuSub>
    </ContextMenuContent>
  )
}

function ActionItem({ action }: { action: DataTableAction }) {
  const Icon = action.icon
  return (
    <>
      {action.separator && <ContextMenuSeparator />}
      <ContextMenuItem
        disabled={action.disabled}
        variant={action.destructive ? 'destructive' : 'default'}
        onSelect={action.onSelect}
      >
        {Icon && <Icon />}
        {action.label}
        {action.shortcut && (
          <ContextMenuShortcut>{action.shortcut}</ContextMenuShortcut>
        )}
      </ContextMenuItem>
    </>
  )
}
