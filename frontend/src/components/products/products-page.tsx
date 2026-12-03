'use client'

import { useState } from 'react'
import { ProductDialog } from '@/components/products/product-dialog'
import { Product } from '@/lib/api-types'
import { ProductsTable } from '@/components/products/products-table'
import {
  UpdateProductDto,
  useChangeProduct,
  useGetProducts
} from '@/hooks/use-products'
import { useGetCategories } from '@/hooks/use-categories'
import { useGetModels } from '@/hooks/use-product-models'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ListSkeleton } from '@/components/ui/list-skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { Button } from '@/components/ui/button'
import { useRouter } from '@/lib/i18n/navigation'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'
import { BusinessRulesHelp } from '@/components/business-rules/business-rules-help'

export function ProductsPage() {
  const t = useTranslations('ProductsPage')
  const tEmpty = useTranslations('EmptyStates')
  const tInventory = useTranslations('Inventory')
  const tAdminProducts = useTranslations('Admin-Products')
  const router = useRouter()
  const role = useAuthStore((state) => state.user?.role)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)

  const {
    data: products,
    isLoading: isLoadingProducts,
    isError: isErrorProducts,
    refetch: refetchProducts
  } = useGetProducts()
  const {
    data: categories,
    isLoading: isLoadingCategories,
    isError: isErrorCategories,
    refetch: refetchCategories
  } = useGetCategories()
  const {
    data: models,
    isLoading: isLoadingModels,
    isError: isErrorModels,
    refetch: refetchModels
  } = useGetModels()
  const { mutate: changeProduct } = useChangeProduct(useQueryClient())

  const handleEditProduct = (product: Product) => {
    setSelectedProduct(product)
    setIsDialogOpen(true)
  }

  const handleSaveProduct = async (id: string, dto: UpdateProductDto) => {
    changeProduct({ id, dto })
  }

  const isLoading = isLoadingProducts || isLoadingCategories || isLoadingModels
  const isError = isErrorProducts || isErrorCategories || isErrorModels

  if (isLoading) {
    return <ListSkeleton />
  }

  if (isError) {
    return (
      <ErrorState
        onRetry={() => {
          refetchProducts()
          refetchCategories()
          refetchModels()
        }}
      />
    )
  }

  if (!products || !categories || !models) {
    return (
      <EmptyState title={t('emptyTitle')} description={t('emptyDescription')} />
    )
  }

  const isReseller = role === 'RESELLER'
  const pageTitle = isReseller ? tInventory('title') : tAdminProducts('title')

  return (
    <div className="flex-1 space-y-4 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {pageTitle}
        </h2>
        <BusinessRulesHelp topic="products" />
      </div>
      {products.length === 0 ? (
        isReseller ? (
          <EmptyState
            title={tEmpty('inventoryReseller.title')}
            description={tEmpty('inventoryReseller.description')}
            action={
              <Button
                className="min-h-11"
                onClick={() => router.push('/my-space/shipments')}
              >
                {tEmpty('inventoryReseller.action')}
              </Button>
            }
          />
        ) : (
          <EmptyState
            title={tEmpty('products.title')}
            description={tEmpty('products.description')}
            action={
              can(role, 'create', 'batch') ? (
                <Button
                  className="min-h-11"
                  onClick={() => router.push('/home/batches')}
                >
                  {tEmpty('products.action')}
                </Button>
              ) : undefined
            }
          />
        )
      ) : (
        <ProductsTable
          productModels={models}
          categories={categories}
          products={products}
          handleEditProduct={handleEditProduct}
        />
      )}

      <ProductDialog
        product={selectedProduct}
        models={models}
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSave={handleSaveProduct}
      />
    </div>
  )
}
