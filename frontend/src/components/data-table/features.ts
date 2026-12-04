import { rankItem, type RankingInfo } from '@tanstack/match-sorter-utils'
import {
  aggregationFn_count,
  aggregationFn_max,
  aggregationFn_mean,
  aggregationFn_min,
  aggregationFn_sum,
  aggregationFn_uniqueCount,
  cellSelectionFeature,
  columnFacetingFeature,
  columnFilteringFeature,
  columnGroupingFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createExpandedRowModel,
  createFacetedMinMaxValues,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createGroupedRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  filterFn_inNumberRange,
  globalFilteringFeature,
  metaHelper,
  rowAggregationFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  rowPinningFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  type Cell,
  type Column,
  type ColumnDef,
  type FilterFn,
  type Header,
  type Row,
  type RowData,
  type ReactTable
} from '@tanstack/react-table'
import type { LucideIcon } from 'lucide-react'
import type { XlsxCellFormat, XlsxCellValue } from '@/lib/export-xlsx'

export type FacetOption = {
  label: string
  value: string
  icon?: LucideIcon
  /** Classe aplicada ao marcador colorido da opção (ex.: `bg-badge-4`). */
  dotClassName?: string
}

export type DataTableFilterConfig =
  | {
      variant: 'select'
      options?: FacetOption[]
      /**
       * Opções vindas do servidor: recebe o texto digitado e as `options` já
       * chegam filtradas (a lista não filtra de novo).
       */
      onSearch?: (term: string) => void
    }
  | { variant: 'range'; format?: (value: number) => string }
  | { variant: 'date' }

export type DataTableColumnMeta = {
  /** Nome legível da coluna (menus, exportação, cópia). */
  label?: string
  align?: 'start' | 'center' | 'end'
  headerClassName?: string
  cellClassName?: string
  /** Formata o valor bruto para cópia, totais e agregações. */
  format?: (value: unknown) => string
  /** Configuração da exportação para .xlsx. `false` exclui a coluna. */
  export?:
    | false
    | {
        format?: XlsxCellFormat
        value?: (original: any) => XlsxCellValue
      }
  /** Gera um chip de filtro na barra de ferramentas. */
  filter?: DataTableFilterConfig
  /** Exibe o total da coluna (filtrado ou seleção) no rodapé. */
  footerSum?: boolean
}

export type DataTableFilterMeta = { itemRank?: RankingInfo }

/**
 * Filtro "fuzzy" (match-sorter) usado na busca global: tolera erros de
 * digitação, acentos e correspondências parciais.
 */
const fuzzyFilter: FilterFn<any, any> = (row, columnId, value, addMeta) => {
  const raw = row.getValue(columnId)
  if (raw == null) return false
  const itemRank = rankItem(String(raw), String(value))
  addMeta?.({ itemRank })
  return itemRank.passed
}
fuzzyFilter.autoRemove = (value) => !value

/** Multi-seleção de valores (chips de facetas). */
const inSetFilter: FilterFn<any, any> = (row, columnId, value: string[]) => {
  if (!Array.isArray(value) || value.length === 0) return true
  return value.includes(String(row.getValue(columnId)))
}
inSetFilter.autoRemove = (value) => !Array.isArray(value) || value.length === 0

export type DateRangeFilterValue = { from?: string; to?: string }

/** Intervalo de datas inclusivo; filtro em yyyy-MM-dd. */
const dateRangeFilter: FilterFn<any, any> = (
  row,
  columnId,
  value: DateRangeFilterValue
) => {
  const raw = row.getValue(columnId)
  if (!raw) return false
  const time = new Date(raw as string).getTime()
  if (Number.isNaN(time)) return false
  if (value.from && time < new Date(`${value.from}T00:00:00`).getTime())
    return false
  if (value.to && time > new Date(`${value.to}T23:59:59.999`).getTime())
    return false
  return true
}
dateRangeFilter.autoRemove = (value?: DateRangeFilterValue) =>
  !value || (!value.from && !value.to)

export const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  columnFacetingFeature,
  rowSortingFeature,
  rowPaginationFeature,
  columnVisibilityFeature,
  columnOrderingFeature,
  columnSizingFeature,
  columnResizingFeature,
  columnPinningFeature,
  rowSelectionFeature,
  rowPinningFeature,
  columnGroupingFeature,
  rowExpandingFeature,
  rowAggregationFeature,
  cellSelectionFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  groupedRowModel: createGroupedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  facetedMinMaxValues: createFacetedMinMaxValues(),
  filterFns: {
    includesString: filterFn_includesString,
    inNumberRange: filterFn_inNumberRange,
    fuzzy: fuzzyFilter,
    inSet: inSetFilter,
    dateRange: dateRangeFilter
  },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    text: sortFn_text,
    datetime: sortFn_datetime,
    basic: sortFn_basic
  },
  aggregationFns: {
    sum: aggregationFn_sum,
    count: aggregationFn_count,
    mean: aggregationFn_mean,
    min: aggregationFn_min,
    max: aggregationFn_max,
    uniqueCount: aggregationFn_uniqueCount
  },
  columnMeta: metaHelper<DataTableColumnMeta>(),
  filterMeta: metaHelper<DataTableFilterMeta>()
})

export type DataTableFeatures = typeof dataTableFeatures
export type DataTableInstance<TData extends RowData> = ReactTable<
  DataTableFeatures,
  TData
>
export type DataTableRow<TData extends RowData> = Row<DataTableFeatures, TData>
export type DataTableColumn<TData extends RowData> = Column<
  DataTableFeatures,
  TData,
  unknown
>
export type DataTableCell<TData extends RowData> = Cell<
  DataTableFeatures,
  TData,
  unknown
>
export type DataTableHeader<TData extends RowData> = Header<
  DataTableFeatures,
  TData,
  unknown
>
export type DataTableColumnDef<TData extends RowData> = ColumnDef<
  DataTableFeatures,
  TData,
  any
>

/** Helper tipado para definir colunas compatíveis com o DataTable. */
export function createDataTableColumnHelper<TData extends RowData>() {
  return createColumnHelper<DataTableFeatures, TData>()
}

export function getColumnLabel<TData extends RowData>(
  column: DataTableColumn<TData>
) {
  const meta = column.columnDef.meta
  if (meta?.label) return meta.label
  const header = column.columnDef.header
  return typeof header === 'string' ? header : column.id
}
