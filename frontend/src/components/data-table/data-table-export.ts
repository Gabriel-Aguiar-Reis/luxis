import type { RowData } from '@tanstack/react-table'
import { exportToXlsx, type XlsxCellValue } from '@/lib/export-xlsx'
import {
  getColumnLabel,
  type DataTableColumn,
  type DataTableInstance,
  type DataTableRow
} from '@/components/data-table/features'

function exportableColumns<TData extends RowData>(
  table: DataTableInstance<TData>
) {
  return table
    .getVisibleLeafColumns()
    .filter(
      (column) =>
        column.columnDef.meta?.export !== false &&
        (column.accessorFn !== undefined ||
          (column.columnDef.meta?.export && column.columnDef.meta.export.value))
    ) as DataTableColumn<TData>[]
}

function exportValue<TData extends RowData>(
  row: DataTableRow<TData>,
  column: DataTableColumn<TData>
): XlsxCellValue {
  const config = column.columnDef.meta?.export
  if (config && config.value) return config.value(row.original)
  const value = row.getValue(column.id)
  if (value == null) return null
  if (config && (config.format === 'date' || config.format === 'datetime')) {
    const date = new Date(value as string)
    return Number.isNaN(date.getTime()) ? String(value) : date
  }
  if (
    config &&
    ['number', 'integer', 'currency', 'percent'].includes(config.format ?? '')
  ) {
    const n = Number(value)
    return Number.isNaN(n) ? String(value) : n
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value
  return String(value)
}

/** Linhas "folha" (ignora as linhas sintéticas de agrupamento). */
export function leafRows<TData extends RowData>(rows: DataTableRow<TData>[]) {
  const out: DataTableRow<TData>[] = []
  const visit = (list: DataTableRow<TData>[]) => {
    for (const row of list) {
      if (row.getIsGrouped()) visit(row.subRows)
      else out.push(row)
    }
  }
  visit(rows)
  return out
}

export async function exportRowsToXlsx<TData extends RowData>(
  table: DataTableInstance<TData>,
  rows: DataTableRow<TData>[],
  fileName: string,
  sheetName?: string
) {
  const columns = exportableColumns(table)
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')
  await exportToXlsx({
    fileName: `${fileName}-${stamp}`,
    sheetName: sheetName ?? fileName,
    columns: columns.map((column) => {
      const config = column.columnDef.meta?.export
      return {
        header: getColumnLabel(column),
        format: config ? config.format : undefined
      }
    }),
    rows: leafRows(rows).map((row) =>
      columns.map((column) => exportValue(row, column))
    )
  })
}

function tsvField(value: unknown) {
  const text = value == null ? '' : String(value)
  return /[\t\n"]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function formatCellText<TData extends RowData>(
  row: DataTableRow<TData>,
  column: DataTableColumn<TData>
) {
  const value = row.getValue(column.id)
  const format = column.columnDef.meta?.format
  return format ? format(value) : value == null ? '' : String(value)
}

export function rowsToTsv<TData extends RowData>(
  table: DataTableInstance<TData>,
  rows: DataTableRow<TData>[],
  withHeader = true
) {
  const columns = exportableColumns(table)
  const lines = leafRows(rows).map((row) =>
    columns.map((column) => tsvField(formatCellText(row, column))).join('\t')
  )
  if (withHeader)
    lines.unshift(columns.map((c) => tsvField(getColumnLabel(c))).join('\t'))
  return lines.join('\n')
}

export function cellRangesToTsv(ranges: unknown[][][]) {
  return ranges
    .map((grid) =>
      grid
        .map((line) => line.map((value) => tsvField(value)).join('\t'))
        .join('\n')
    )
    .join('\n\n')
}
