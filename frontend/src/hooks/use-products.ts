import {
  useGetProductsPage as useGetProductsPageRaw,
  useGetProductsSummary as useGetProductsSummaryRaw,
  useGetProductsSummaryByCategory as useGetProductsSummaryByCategoryRaw,
  useGetProductHolders as useGetProductHoldersRaw,
  useGetAvailableProducts as useGetAvailableProductsRaw,
  useUpdateProduct as useUpdateProductRaw
} from '@/api/products/products'
import type {
  GetProductsPageParams,
  Product,
  ProductPageResponseDto,
  ProductHolderDto,
  ProductSummaryRowDto,
  ProductCategorySummaryRowDto,
  UpdateProductDto as OrvalUpdateProductDto
} from '@/api/model'
import { queryKeys } from '@/lib/query-keys'
import { unwrapResponse } from '@/lib/unwrap-response'
import { keepPreviousData, QueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

export type UpdateProductDto = OrvalUpdateProductDto
export type UpdateProductResponse = Product

function normalizeValue(value: unknown): { value: string } {
  if (value && typeof value === 'object' && 'value' in value) {
    return { value: String(value.value) }
  }

  return { value: String(value ?? '') }
}

function normalizeProducts(
  products: Product[] | undefined
): Product[] | undefined {
  return products?.map((product) => ({
    ...product,
    serialNumber: normalizeValue(product.serialNumber),
    unitCost: normalizeValue(product.unitCost),
    salePrice: normalizeValue(product.salePrice)
  }))
}

/**
 * Contagem e somas por modelo e status, agregadas no banco: alimenta os KPIs e
 * a lista de modelos sem baixar peça por peça. Sob a chave de produtos, toda
 * invalidação (venda, romaneio, lote…) também o recarrega.
 */
export function useProductsSummary(enabled = true) {
  const result = useGetProductsSummaryRaw({
    query: {
      enabled,
      queryKey: [...queryKeys.products.all(), 'summary'],
      staleTime: 60 * 1000
    }
  })
  return {
    ...result,
    data: unwrapResponse<ProductSummaryRowDto[]>(result.data)
  }
}

/** Uma página de produtos (busca, filtros e ordenação no banco). */
/** Estoque por categoria e status: leve, para KPIs e avisos (sem a lista de modelos). */
export function useProductsSummaryByCategory(enabled = true) {
  const result = useGetProductsSummaryByCategoryRaw({
    query: {
      enabled,
      queryKey: [...queryKeys.products.all(), 'summary-by-category'],
      staleTime: 60 * 1000
    }
  })
  return {
    ...result,
    data: unwrapResponse<ProductCategorySummaryRowDto[]>(result.data)
  }
}

export function useProductsPage(params: GetProductsPageParams, enabled = true) {
  const result = useGetProductsPageRaw(params, {
    query: {
      enabled,
      // Sob `products`: toda invalidação de produtos recarrega as páginas.
      queryKey: [...queryKeys.products.all(), 'page', params],
      placeholderData: keepPreviousData,
      staleTime: 30 * 1000
    }
  })
  const page = unwrapResponse<ProductPageResponseDto>(result.data)
  return {
    ...result,
    data: page && {
      ...page, // O DTO traz textos simples; `normalizeProducts` os põe no formato `{ value }`.
      items: normalizeProducts(page.items as unknown as Product[]) ?? []
    }
  }
}

export function useGetAvailableProducts(enabled = true) {
  const result = useGetAvailableProductsRaw({
    query: {
      queryKey: queryKeys.products.available(),
      enabled,
      staleTime: 1 * 60 * 1000
    }
  })
  return {
    ...result,
    data: normalizeProducts(unwrapResponse<Product[]>(result.data))
  }
}

export function useChangeProduct(queryClient: QueryClient) {
  const t = useTranslations('HookFeedback.products')

  const mutation = useUpdateProductRaw({
    mutation: {
      onSuccess: async () => {
        toast.success(t('updateSuccess'))
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: queryKeys.products.all()
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.products.available()
          })
        ])
      },
      onError: () => {
        toast.error(t('updateError'))
      }
    }
  })

  return {
    ...mutation,
    mutate: ({ id, dto }: { id: string; dto: UpdateProductDto }) =>
      mutation.mutate({ id, data: dto }),
    mutateAsync: ({ id, dto }: { id: string; dto: UpdateProductDto }) =>
      mutation.mutateAsync({ id, data: dto })
  }
}

/**
 * Quem está com cada peça da página que está na tela (admin). Sob a chave de
 * produtos: romaneio, transferência e venda a recarregam.
 */
export function useProductHolders(ids: string[], enabled = true) {
  const result = useGetProductHoldersRaw(
    { ids },
    {
      query: {
        enabled: enabled && ids.length > 0,
        queryKey: [...queryKeys.products.all(), 'holders', ids],
        staleTime: 60 * 1000
      }
    }
  )
  return {
    ...result,
    data: unwrapResponse<ProductHolderDto[]>(result.data)
  }
}
