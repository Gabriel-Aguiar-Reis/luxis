'use client'

import type { RowData } from '@tanstack/react-table'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { DataTableInstance } from '@/components/data-table/features'

export const PAGE_SIZES = [25, 50, 100, 250]

export function DataTablePagination<TData extends RowData>({
  table,
  isMobile,
  total: serverTotal
}: {
  table: DataTableInstance<TData>
  isMobile: boolean
  /** Total do servidor (modo `server`); senão, o das linhas filtradas. */
  total?: number
}) {
  const t = useTranslations('DataTable')
  const selected = table.getSelectedRowModel().rows.length
  const total = serverTotal ?? table.getFilteredRowModel().rows.length
  const { pageIndex, pageSize } = table.state.pagination
  const pageCount = Math.max(1, table.getPageCount())

  return (
    <div className="bg-surface/60 flex h-11 shrink-0 items-center justify-between gap-3 border-t px-3 text-xs md:px-4">
      <div className="text-muted-foreground min-w-0 truncate tabular">
        {selected > 0
          ? t('rowsSelected', { count: selected, total })
          : t('rowsTotal', { count: total })}
      </div>
      <div className="flex items-center gap-3">
        {!isMobile && (
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground hidden whitespace-nowrap @2xl/table:inline">
              {t('rowsPerPage')}
            </span>
            <Select
              value={String(pageSize)}
              onValueChange={(value) => table.setPageSize(Number(value))}
            >
              <SelectTrigger size="sm" className="h-7 w-[72px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent side="top">
                {PAGE_SIZES.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <span className="text-muted-foreground hidden whitespace-nowrap tabular @md/table:inline">
          {t('pageOf', { current: pageIndex + 1, total: pageCount })}
        </span>
        <div className="flex items-center gap-1">
          {!isMobile && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="hidden @xl/table:inline-flex"
              onClick={() => table.firstPage()}
              disabled={!table.getCanPreviousPage()}
              aria-label={t('firstPage')}
            >
              <ChevronsLeft />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label={t('previousPage')}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label={t('nextPage')}
          >
            <ChevronRight />
          </Button>
          {!isMobile && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="hidden @xl/table:inline-flex"
              onClick={() => table.lastPage()}
              disabled={!table.getCanNextPage()}
              aria-label={t('lastPage')}
            >
              <ChevronsRight />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
