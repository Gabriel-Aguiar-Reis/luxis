import { useEffect, useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Gem } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  GetOneSaleResponse,
  UpdateSaleDto,
  useGetAvailableProductsToSell
} from '@/hooks/use-sales'
import { useFormatters } from '@/lib/use-formatters'
import {
  FormField,
  FormShell,
  ProductPicker,
  sumPrices
} from '@/components/form'
import {
  categoriesToPickerGroups,
  withSaleProducts
} from '@/components/sales/picker-groups'

type SaleFormValues = { productIds: string[] }

type SaleDialogProps = {
  isOpen: boolean
  onClose: () => void
  onSave: (id: string, dto: UpdateSaleDto) => void | Promise<void>
  sale: GetOneSaleResponse | null
}

export function SaleDialog({ isOpen, onClose, onSave, sale }: SaleDialogProps) {
  const t = useTranslations('SaleEditDialog')
  const tCreate = useTranslations('SaleCreateForm')
  const { currency } = useFormatters()
  const saleSchema = z.object({
    productIds: z
      .array(z.string().trim().min(1))
      .min(1, tCreate('validation.selectAtLeastOneProduct'))
  })

  const form = useForm<SaleFormValues>({
    resolver: zodResolver(saleSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      productIds: sale?.products.map((p) => p.id) || []
    }
  })
  const { reset } = form

  const { data: res, isLoading } = useGetAvailableProductsToSell(isOpen)

  // Ao trocar de venda, os produtos dela viram o valor inicial (não "sujo").
  useEffect(() => {
    reset({ productIds: sale?.products.map((p) => p.id) ?? [] })
  }, [sale, reset])

  const productIds = useWatch({ control: form.control, name: 'productIds' })
  const groups = useMemo(
    () =>
      withSaleProducts(
        categoriesToPickerGroups(res?.data ?? []),
        sale?.products
      ),
    [res?.data, sale?.products]
  )

  const handleClose = () => {
    reset({ productIds: [] })
    onClose()
  }

  const onSubmit = (data: SaleFormValues) => {
    const dto: UpdateSaleDto = data
    if (sale) {
      onSave(sale.id, dto)
    }
    handleClose()
  }

  if (!sale) {
    return null
  }

  const ids = productIds ?? []

  return (
    <FormShell
      variant="sheet"
      open={isOpen}
      onClose={handleClose}
      form={form}
      onSubmit={onSubmit}
      title={t('title')}
      description={t('description')}
      submitLabel={t('saveChanges')}
      cancelLabel={t('cancel')}
      footerSummary={
        ids.length > 0
          ? `${tCreate('footerCount', { count: ids.length })} · ${currency(sumPrices(groups, ids))}`
          : undefined
      }
      sections={[
        {
          id: 'products',
          title: tCreate('sections.products'),
          description: t('productPickerDescription'),
          icon: Gem,
          fields: ['productIds'],
          content: (
            <FormField
              control={form.control}
              name="productIds"
              label={tCreate('products')}
              required
              render={({ field }) => (
                <ProductPicker
                  {...field}
                  onChange={(next) =>
                    form.setValue('productIds', next, {
                      shouldValidate: true,
                      shouldDirty: true
                    })
                  }
                  groups={groups}
                  loading={isLoading}
                  title={t('productPickerTitle')}
                  description={t('productPickerDescription')}
                />
              )}
            />
          )
        }
      ]}
    />
  )
}
