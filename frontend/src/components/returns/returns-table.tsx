import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent
} from '@/components/ui/card'
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell
} from '@/components/ui/table'
import { ReturnStatus } from '@/lib/api-types'
import {
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  FilePen,
  Expand
} from 'lucide-react'
import { useState } from 'react'
import {
  ReturnFiltersType,
  ReturnsFilters
} from '@/components/returns/returns-filters'
import { Filter } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { enUS, ptBR } from 'date-fns/locale'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu'
import {
  GetAllReturnsResponse,
  GetOneReturnResponse
} from '@/hooks/use-returns'
import { ReturnProductsList } from '@/components/returns/return-products-list'
import { useLocale, useTranslations } from 'next-intl'
import { isEditableStatus } from '@/lib/permissions'

type ReturnsTableProps = {
  returns: GetAllReturnsResponse
  onEdit?: (ret: GetOneReturnResponse) => void
  onEditStatus?: (ret: GetOneReturnResponse) => void
  onDelete?: (ret: GetOneReturnResponse) => void
  returnsPerPage?: number
}

export function ReturnsTable({
  returns,
  onEdit,
  onEditStatus,
  onDelete,
  returnsPerPage = 10
}: ReturnsTableProps) {
  const locale = useLocale()
  const t = useTranslations('ReturnsTable')
  const showActions = Boolean(onEdit || onEditStatus || onDelete)
  const columnCount = showActions ? 5 : 4
  const [filters, setFilters] = useState<ReturnFiltersType>({})
  const [isFiltersVisible, setIsFiltersVisible] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [_isProductDialogOpen, _setIsProductDialogOpen] = useState(false)
  const [_selectedReturn, _setSelectedReturn] =
    useState<GetOneReturnResponse | null>(null)

  const filteredReturns = returns.filter((ret) => {
    let match = true
    if (filters.status) {
      match = match && ret.status === filters.status
    }
    if (filters.reseller) {
      match =
        match &&
        ret.resellerName?.toLowerCase().includes(filters.reseller.toLowerCase())
    }
    if (filters.createdAt) {
      // Comparar apenas a data (yyyy-MM-dd)
      const filterDate = format(parseISO(filters.createdAt), 'yyyy-MM-dd')
      const createdAt = ret.createdAt
        ? format(new Date(ret.createdAt), 'yyyy-MM-dd')
        : ''
      match = match && createdAt === filterDate
    }
    return match
  })

  const totalPages = Math.max(
    1,
    Math.ceil(filteredReturns.length / returnsPerPage)
  )
  const paginatedReturns = filteredReturns.slice(
    (currentPage - 1) * returnsPerPage,
    currentPage * returnsPerPage
  )
  const emptyRows = returnsPerPage - paginatedReturns.length

  const formatDate = (dateString: string) => {
    try {
      return format(parseISO(dateString), 'P', {
        locale: locale === 'en' ? enUS : ptBR
      })
    } catch (_error) {
      return t('invalidDate')
    }
  }

  const formatStatus = (status: ReturnStatus) => {
    const statusMap: Record<
      ReturnStatus,
      { label: string; className: string }
    > = {
      APPROVED: {
        label: t('statuses.APPROVED'),
        className: 'bg-[var(--badge-3)] text-[var(--badge-text-3)]'
      },
      CANCELLED: {
        label: t('statuses.CANCELLED'),
        className: 'bg-[var(--badge-6)] text-[var(--badge-text-6)]'
      },
      RETURNED: {
        label: t('statuses.RETURNED'),
        className: 'bg-[var(--badge-4)] text-[var(--badge-text-4)]'
      },
      PENDING: {
        label: t('statuses.PENDING'),
        className: 'bg-[var(--badge-5)] text-[var(--badge-text-5)]'
      }
    }

    const { label, className } = statusMap[status] || {
      label: status,
      className: ''
    }
    return (
      <span
        className={`rounded-full px-2 py-1 text-xs font-medium ${className}`}
      >
        {label}
      </span>
    )
  }

  return (
    <>
      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-lg sm:text-xl">
                {t('managementTitle')}
              </CardTitle>
              <Button
                variant={isFiltersVisible ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => setIsFiltersVisible(!isFiltersVisible)}
                className="w-full sm:w-auto"
              >
                <Filter className="mr-2 h-4 w-4" />
                {t('filters')}
              </Button>
            </div>
            <CardDescription>{t('managementDescription')}</CardDescription>
          </CardHeader>
          <CardContent>
            {isFiltersVisible && (
              <ReturnsFilters
                onFilterChange={(f) => {
                  setFilters(f)
                  setCurrentPage(1)
                }}
                initialFilters={filters}
              />
            )}
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-32.5">
                      {t('returnDate')}
                    </TableHead>
                    <TableHead className="min-w-37.5">
                      {t('reseller')}
                    </TableHead>
                    <TableHead className="min-w-20">{t('products')}</TableHead>
                    <TableHead className="min-w-25">{t('status')}</TableHead>
                    {showActions && (
                      <TableHead className="min-w-25 text-right">
                        {t('actions')}
                      </TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedReturns.length > 0 ? (
                    <>
                      {paginatedReturns.map((ret) => (
                        <TableRow key={ret.id}>
                          <TableCell>{formatDate(ret.createdAt)}</TableCell>
                          <TableCell>{ret.resellerName}</TableCell>
                          <TableCell>
                            <ReturnProductsList
                              products={ret.products}
                              trigger={
                                <Button className="h-8 w-8" variant="outline">
                                  <Expand className="h-4 w-4" />
                                </Button>
                              }
                            />
                          </TableCell>
                          <TableCell>{formatStatus(ret.status)}</TableCell>

                          {showActions && (
                            <TableCell className="text-right">
                              <DropdownMenu modal={false}>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="min-h-11 min-w-11"
                                    aria-label={t('actions')}
                                  >
                                    <Ellipsis />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuLabel>
                                    <div className="flex items-center">
                                      <Pencil className="mr-2 h-4 w-4" />
                                      {t('edit')}
                                    </div>
                                  </DropdownMenuLabel>
                                  <DropdownMenuSeparator />
                                  {onEdit && (
                                    <DropdownMenuItem
                                      onClick={() => onEdit(ret)}
                                      disabled={!isEditableStatus(ret.status)}
                                    >
                                      <FilePen className="mr-2 h-4 w-4" />
                                      {t('info')}
                                    </DropdownMenuItem>
                                  )}
                                  {onEditStatus && (
                                    <DropdownMenuItem
                                      onClick={() => onEditStatus(ret)}
                                    >
                                      <FilePen className="mr-2 h-4 w-4" />
                                      {t('statusAction')}
                                    </DropdownMenuItem>
                                  )}
                                  {onDelete && (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        className="text-text-destructive"
                                        onClick={() => onDelete(ret)}
                                        disabled={!isEditableStatus(ret.status)}
                                      >
                                        <Trash2 className="mr-2 h-4 w-4" />
                                        {t('delete')}
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                  {!isEditableStatus(ret.status) && (
                                    <p className="text-muted-foreground max-w-52 px-2 py-1.5 text-xs">
                                      {t('onlyPendingHint')}
                                    </p>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                      {Array.from({
                        length: emptyRows > 0 ? emptyRows : 0
                      }).map((_, idx) => (
                        <TableRow key={`empty-${idx}`}>
                          <TableCell
                            colSpan={columnCount}
                            style={{ height: 57 }}
                          />
                        </TableRow>
                      ))}
                    </>
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={columnCount}
                        className="h-24 text-center"
                      >
                        {t('noReturnsFound')}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            {totalPages > 1 && (
              <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row sm:justify-end">
                <div className="text-sm">
                  {t('page', { current: currentPage, total: totalPages })}
                </div>
                <ButtonGroup>
                  <ButtonGroup>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setCurrentPage((prev) => Math.max(prev - 1, 1))
                      }
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      <span className="sr-only">{t('previousPage')}</span>
                    </Button>
                  </ButtonGroup>
                  <ButtonGroup>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                      }
                      disabled={currentPage === totalPages}
                    >
                      <ChevronRight className="h-4 w-4" />
                      <span className="sr-only">{t('nextPage')}</span>
                    </Button>
                  </ButtonGroup>
                </ButtonGroup>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      {/* O dialog agora é controlado por trigger, não precisa de instância global */}
    </>
  )
}
