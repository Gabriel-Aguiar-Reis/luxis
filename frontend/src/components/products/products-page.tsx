'use client'

import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import type { Category, Product, ProductModel } from '@/lib/api-types'
import { ProductDialog } from '@/components/products/product-dialog'
import {
  type ProductHolder,
  ProductsTable
} from '@/components/products/products-table'
import {
  type UpdateProductDto,
  useChangeProduct,
  useGetProducts
} from '@/hooks/use-products'
import { useGetCategories } from '@/hooks/use-categories'
import { useGetModels } from '@/hooks/use-product-models'
import { useGetBatches } from '@/hooks/use-batches'
import { useGetShipments } from '@/hooks/use-shipments'
import { useGetTransfers } from '@/hooks/use-transfers'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { Button } from '@/components/ui/button'
import { useRouter } from '@/lib/i18n/navigation'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'
import {
  InventoryKpis,
  ProductsKpis
} from '@/components/kpi/screens/products-kpis'
import { KpiStripBody } from '@/components/kpi/kpi-strip'

const EMPTY: never[] = []

type SharedProps = {
  products: Product[]
  productModels: ProductModel[]
  categories: Category[]
  isLoading: boolean
  emptyState: React.ReactNode
}

/** Lista do admin/assistente: cruza lotes, romaneios e transferências. */
function AdminProducts({
  onEdit,
  ...props
}: SharedProps & { onEdit?: (product: Product) => void }) {
  const { data: batches, isLoading: isLoadingBatches } = useGetBatches()
  const { data: shipments } = useGetShipments()
  const { data: transfers } = useGetTransfers()

  const holders = useMemo(() => {
    const map = new Map<string, ProductHolder>()
    const register = (productId: string, name: string, since: string) => {
      const current = map.get(productId)
      if (!current || since > current.since) map.set(productId, { name, since })
    }
    for (const shipment of shipments ?? []) {
      if (shipment.status === 'CANCELLED') continue
      for (const product of shipment.products) {
        register(product.id, shipment.resellerName, shipment.createdAt)
      }
    }
    for (const transfer of transfers ?? []) {
      if (transfer.status !== 'FINISHED') continue
      register(
        transfer.productId,
        transfer.toResellerName,
        transfer.transferDate
      )
    }
    return map
  }, [shipments, transfers])

  return (
    <ProductsTable
      variant="admin"
      {...props}
      isLoading={props.isLoading || isLoadingBatches}
      batches={batches ?? EMPTY}
      holders={holders}
      onEdit={onEdit}
    />
  )
}

export function ProductsPage() {
  const tEmpty = useTranslations('EmptyStates')
  const router = useRouter()
  const storedRole = useAuthStore((state) => state.user?.role)
  // Só confia no papel depois de montar: evita hidratação divergente e chamadas admin de revendedora.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const role = mounted ? storedRole : undefined
  const isReseller = role === 'RESELLER'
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

  const isLoading = isLoadingProducts || isLoadingCategories || isLoadingModels
  const isError = isErrorProducts || isErrorCategories || isErrorModels

  if (isError) {
    return (
      <div className="p-4">
        <ErrorState
          onRetry={() => {
            refetchProducts()
            refetchCategories()
            refetchModels()
          }}
        />
      </div>
    )
  }

  const shared: SharedProps = {
    products: products ?? EMPTY,
    productModels: models ?? EMPTY,
    categories: categories ?? EMPTY,
    isLoading,
    emptyState: isReseller ? (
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
  }

  return (
    <>
      {role ? isReseller ? <InventoryKpis /> : <ProductsKpis /> : null}
      <KpiStripBody>
        {!role ? null : isReseller ? (
          <ProductsTable
            variant="reseller"
            {...shared}
            onSell={
              can(role, 'create', 'sale')
                ? () => router.push('/my-space/sales/create')
                : undefined
            }
          />
        ) : (
          <AdminProducts
            {...shared}
            onEdit={
              can(role, 'update', 'product')
                ? (product) => {
                    setSelectedProduct(product)
                    setIsDialogOpen(true)
                  }
                : undefined
            }
          />
        )}
      </KpiStripBody>

      {!isReseller && (
        <ProductDialog
          product={selectedProduct}
          models={models ?? EMPTY}
          isOpen={isDialogOpen}
          onClose={() => setIsDialogOpen(false)}
          onSave={async (id: string, dto: UpdateProductDto) => {
            changeProduct({ id, dto })
          }}
        />
      )}
    </>
  )
}
