import { useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Gem, UserRound } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useResellerPicker } from '@/hooks/use-users'
import { useGetAvailableProducts } from '@/hooks/use-products'
import { useGetModels } from '@/hooks/use-product-models'
import { CreateShipmentDto } from '@/hooks/use-shipments'
import { useFormatters } from '@/lib/use-formatters'
import {
  FormCombobox,
  FormField,
  FormShell,
  FormSummary,
  ProductPicker,
  SelectedProductsList,
  groupProductsByModel,
  sumPrices
} from '@/components/form'

type ShipmentFormValues = {
  resellerId: string
  productIds: string[]
}

export function ShipmentCreateDialog({
  isOpen,
  onClose,
  onCreate
}: {
  isOpen: boolean
  onClose: () => void
  onCreate: (dto: CreateShipmentDto) => void
}) {
  const t = useTranslations('ShipmentCreateDialog')
  const tForms = useTranslations('Forms.picker')
  const { currency } = useFormatters()
  const shipmentSchema = z.object({
    resellerId: z.string().trim().min(1, t('validation.reseller')),
    productIds: z
      .array(z.string().trim().min(1))
      .min(1, t('validation.products'))
  })

  const form = useForm<ShipmentFormValues>({
    resolver: zodResolver(shipmentSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { resellerId: '', productIds: [] }
  })
  const { reset, setValue } = form
  const [resellerId, productIds = []] = useWatch({
    control: form.control,
    name: ['resellerId', 'productIds']
  })

  const {
    options: resellers,
    isLoading: isLoadingUsers,
    onSearchChange: onResellerSearch
  } = useResellerPicker(resellerId || undefined)

  const { data: availableProducts, isLoading: isLoadingProducts } =
    useGetAvailableProducts()
  const { data: productModels } = useGetModels()

  const groups = useMemo(
    () =>
      groupProductsByModel(
        availableProducts,
        productModels,
        tForms('unknownModel')
      ),
    [availableProducts, productModels, tForms]
  )
  const resellerName = resellers.find((r) => r.value === resellerId)?.label

  const onSubmit = (data: ShipmentFormValues) => {
    const dto: CreateShipmentDto = data
    onCreate(dto)
    onClose()
    reset()
  }

  const handleClose = () => {
    reset()
    onClose()
  }

  return (
    <FormShell
      variant="sheet"
      open={isOpen}
      onClose={handleClose}
      form={form}
      onSubmit={onSubmit}
      title={t('title')}
      description={t('description')}
      submitLabel={t('createShipment')}
      cancelLabel={t('cancel')}
      footerSummary={
        productIds.length > 0
          ? `${tForms('selectedCount', { count: productIds.length })} · ${currency(sumPrices(groups, productIds))}`
          : undefined
      }
      sections={[
        {
          id: 'reseller',
          title: t('sections.reseller'),
          stepLabel: t('reseller'),
          description: t('sections.resellerHint'),
          icon: UserRound,
          fields: ['resellerId'],
          content: (
            <FormField
              control={form.control}
              name="resellerId"
              label={t('reseller')}
              required
              render={({ field }) => (
                <FormCombobox
                  {...field}
                  onChange={(value) => {
                    field.onChange(value)
                    // Trocar a revendedora recomeça a escolha das peças.
                    setValue('productIds', [], { shouldValidate: false })
                  }}
                  icon={UserRound}
                  options={resellers}
                  onSearchChange={onResellerSearch}
                  loading={isLoadingUsers}
                  placeholder={t('selectReseller')}
                  searchPlaceholder={t('searchReseller')}
                  emptyText={t('noResellersFound')}
                />
              )}
            />
          ),
          summary: (
            <FormSummary
              items={[{ label: t('reseller'), value: resellerName }]}
            />
          )
        },
        {
          id: 'products',
          title: t('sections.products'),
          stepLabel: t('products'),
          description: t('sections.productsHint'),
          icon: Gem,
          fields: ['productIds'],
          content: (
            <FormField
              control={form.control}
              name="productIds"
              label={t('products')}
              required
              render={({ field }) => (
                <ProductPicker
                  {...field}
                  onChange={(ids) =>
                    setValue('productIds', ids, {
                      shouldValidate: true,
                      shouldDirty: true
                    })
                  }
                  groups={groups}
                  loading={isLoadingProducts}
                  disabled={!resellerId}
                  disabledHint={t('pickResellerFirst')}
                  title={t('pickerTitle')}
                  description={
                    resellerName
                      ? t('pickerDescription', { resellerName })
                      : undefined
                  }
                />
              )}
            />
          ),
          summary: <SelectedProductsList groups={groups} value={productIds} />
        }
      ]}
    />
  )
}
