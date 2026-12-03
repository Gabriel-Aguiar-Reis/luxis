import { ProductFilters } from '@/components/products/product-filters'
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
import { Category, Product, ProductModel, ProductStatus } from '@/lib/api-types'
import { Filter, FileEdit, ChevronLeft, ChevronRight } from 'lucide-react'
import { useAuthStore } from '@/stores/use-auth-store'
import { useLocale, useTranslations } from 'next-intl'
import { cloudinaryThumb } from '@/lib/cloudinary'

type ProductFiltersType = {
  serialNumber?: string
  status?: ProductStatus
  categoryId?: string
  modelId?: string
  minPrice?: number
  maxPrice?: number
}

type ProductsTableProps = {
  productModels: ProductModel[]
  categories: Category[]
  products: Product[]
  productsPerPage?: number
  handleEditProduct: (product: Product) => void
}

import { useState } from 'react'

export function ProductsTable({
  productModels,
  categories,
  products,
  productsPerPage = 10,
  handleEditProduct
}: ProductsTableProps) {
  const locale = useLocale()
  const t = useTranslations('ProductsTable')
  const { user } = useAuthStore()
  const [isFiltersVisible, setIsFiltersVisible] = useState(false)
  const [filters, setFilters] = useState<ProductFiltersType>({})
  const [currentPage, setCurrentPage] = useState(1)

  const applyFilters = (products: Product[], filters: ProductFiltersType) => {
    let filteredProducts = [...products]
    let filteredModels = [...productModels]

    if (filters.serialNumber) {
      filteredProducts = filteredProducts.filter((product) =>
        product.serialNumber.value
          .toLowerCase()
          .includes(filters.serialNumber!.toLowerCase())
      )
    }

    if (filters.status) {
      filteredProducts = filteredProducts.filter(
        (product) => product.status === filters.status
      )
    }

    if (filters.modelId) {
      filteredProducts = filteredProducts.filter(
        (product) => product.modelId === filters.modelId
      )
    }

    if (filters.categoryId) {
      filteredModels = filteredModels.filter(
        (model) => model.categoryId === filters.categoryId
      )
      filteredProducts = filteredProducts.filter(
        (product) =>
          product.modelId &&
          filteredModels.some((m) => m.id === product.modelId)
      )
    }

    return filteredProducts
  }

  const filteredProducts = applyFilters(products, filters)
  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / productsPerPage)
  )
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * productsPerPage,
    currentPage * productsPerPage
  )
  const emptyRows = productsPerPage - paginatedProducts.length
  const currencyFormatter = new Intl.NumberFormat(
    locale === 'en' ? 'en-US' : 'pt-BR',
    { style: 'currency', currency: 'BRL' }
  )
  const formatStatus = (status: ProductStatus) => {
    const statusMap: Record<
      ProductStatus,
      { label: string; className: string }
    > = {
      IN_STOCK: {
        label: t('statuses.IN_STOCK'),
        className: 'bg-[var(--badge-5)] text-[var(--badge-text-5)]'
      },
      ASSIGNED: {
        label: t('statuses.ASSIGNED'),
        className: 'bg-[var(--badge-3)] text-[var(--badge-text-3)]'
      },
      SOLD: {
        label: t('statuses.SOLD'),
        className: 'bg-[var(--badge-4)] text-[var(--badge-text-4)]'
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
          <div className="space-y-4">
            {isFiltersVisible && (
              <ProductFilters
                onFilterChange={(newFilters) => {
                  setFilters(newFilters)
                  setCurrentPage(1)
                }}
                initialFilters={filters}
                categories={categories}
                productModels={productModels}
              />
            )}

            <>
              {/* Mobile: cards */}
              <div className="flex flex-col gap-2 md:hidden">
                {paginatedProducts.length > 0 ? (
                  paginatedProducts.map((product) => {
                    const model = productModels.find(
                      (m) => m.id === product.modelId
                    )
                    return (
                      <div
                        key={product.id}
                        className="flex items-center gap-3 rounded-lg border p-3"
                      >
                        {model?.photoUrl ? (
                          <img
                            src={cloudinaryThumb(model.photoUrl.value, 160)}
                            alt={model.name.value}
                            width={56}
                            height={56}
                            loading="lazy"
                            decoding="async"
                            className="size-14 shrink-0 rounded-md object-cover"
                          />
                        ) : (
                          <div className="bg-muted text-muted-foreground flex size-14 shrink-0 items-center justify-center rounded-md text-center text-[10px] leading-tight">
                            {t('noPhoto')}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">
                            {model ? model.name.value : '-'}
                          </div>
                          <div className="text-muted-foreground truncate text-xs">
                            {t('serialNumber')}: {product.serialNumber.value}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold">
                              {currencyFormatter.format(
                                Number(product.salePrice.value)
                              )}
                            </span>
                            {formatStatus(product.status)}
                          </div>
                        </div>
                        {user?.role !== 'RESELLER' &&
                          product.status !== 'SOLD' && (
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => handleEditProduct(product)}
                            >
                              <FileEdit className="h-4 w-4" />
                              <span className="sr-only">{t('edit')}</span>
                            </Button>
                          )}
                      </div>
                    )
                  })
                ) : (
                  <p className="text-muted-foreground py-6 text-center text-sm">
                    {t('noProductsFound')}
                  </p>
                )}
              </div>
              <div className="hidden overflow-x-auto rounded-md border md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-25">
                        {t('serialNumber')}
                      </TableHead>
                      <TableHead className="min-w-20">{t('photo')}</TableHead>
                      <TableHead className="min-w-30">{t('model')}</TableHead>
                      <TableHead className="min-w-25">
                        {t('unitCost')}
                      </TableHead>
                      <TableHead className="min-w-25">
                        {t('salePrice')}
                      </TableHead>
                      <TableHead className="min-w-25">{t('status')}</TableHead>
                      <TableHead className="min-w-25 text-right">
                        {t('actions')}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedProducts.length > 0 ? (
                      <>
                        {paginatedProducts.map((product) => {
                          const model = productModels.find(
                            (m) => m.id === product.modelId
                          )
                          return (
                            <TableRow key={product.id}>
                              <TableCell className="font-medium">
                                {product.serialNumber.value}
                              </TableCell>
                              <TableCell>
                                {model?.photoUrl ? (
                                  <img
                                    src={cloudinaryThumb(model.photoUrl.value)}
                                    alt={model.name.value}
                                    width={40}
                                    height={40}
                                    loading="lazy"
                                    decoding="async"
                                    className="h-10 w-10 rounded object-cover"
                                  />
                                ) : (
                                  <span className="text-muted-foreground text-xs">
                                    {t('noPhoto')}
                                  </span>
                                )}
                              </TableCell>
                              <TableCell>
                                {model ? model.name.value : '-'}
                              </TableCell>
                              <TableCell>
                                {currencyFormatter.format(
                                  Number(product.unitCost.value)
                                )}
                              </TableCell>
                              <TableCell>
                                {currencyFormatter.format(
                                  Number(product.salePrice.value)
                                )}
                              </TableCell>
                              <TableCell>
                                {formatStatus(product.status)}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex justify-end gap-2">
                                  {user?.role !== 'RESELLER' &&
                                    product.status !== 'SOLD' && (
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() =>
                                          handleEditProduct(product)
                                        }
                                      >
                                        <FileEdit className="h-4 w-4" />
                                        <span className="sr-only">
                                          {t('edit')}
                                        </span>
                                      </Button>
                                    )}
                                  {/* <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() =>
                                        handleDeleteProduct(product.id)
                                      }
                                    >
                                      <Trash2 className="h-4 w-4" />
                                      <span className="sr-only">Excluir</span>
                                    </Button> */}
                                </div>
                              </TableCell>
                            </TableRow>
                          )
                        })}
                        {Array.from({
                          length: emptyRows > 0 ? emptyRows : 0
                        }).map((_, idx) => (
                          <TableRow key={`empty-${idx}`}>
                            <TableCell colSpan={7} style={{ height: 57 }} />
                          </TableRow>
                        ))}
                      </>
                    ) : (
                      <TableRow>
                        <TableCell colSpan={7} className="h-24 text-center">
                          {t('noProductsFound')}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              {totalPages > 1 && (
                <div className="flex flex-col items-center justify-between gap-3 sm:flex-row sm:justify-end">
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
                          setCurrentPage((prev) =>
                            Math.min(prev + 1, totalPages)
                          )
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
            </>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
