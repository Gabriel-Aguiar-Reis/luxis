import { useEffect, useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Gem, UserRound } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useResellerPicker } from '@/hooks/use-users'
import { useGetInventoryById } from '@/hooks/use-inventory'
import {
  GetOneShipmentResponse,
  UpdateShipmentDto
} from '@/hooks/use-shipments'
import {
  FormCombobox,
  FormField,
  FormShell,
  FormSummary,
  ProductPicker,
  SelectedProductsList,
  groupProductsByModel
} from '@/components/form'

type ShipmentFormValues = {
  resellerId: string
  productIds: string[]
}

type ShipmentDialogProps = {
  isOpen: boolean
  onClose: () => void
  onSave: (id: string, dto: UpdateShipmentDto) => void | Promise<void>
  shipment: GetOneShipmentResponse | null
}

export function ShipmentDialog({
  isOpen,
  onClose,
  onSave,
  shipment
}: ShipmentDialogProps) {
  const t = useTranslations('ShipmentDialog')
  const tCreate = useTranslations('ShipmentCreateDialog')
  const tPicker = useTranslations('Forms.picker')
  const shipmentSchema = z.object({
    resellerId: z.string().trim().min(1, tCreate('validation.reseller')),
    productIds: z
      .array(z.string().trim().min(1))
      .min(1, tCreate('validation.products'))
  })

  const form = useForm<ShipmentFormValues>({
    resolver: zodResolver(shipmentSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      productIds: shipment?.products.map((p) => p.id) || [],
      resellerId: shipment?.resellerId || ''
    }
  })
  const { reset, setValue } = form

  useEffect(() => {
    reset({
      productIds: shipment?.products.map((p) => p.id) ?? [],
      resellerId: shipment?.resellerId ?? ''
    })
  }, [shipment, reset])

  const [resellerId, productIds = []] = useWatch({
    control: form.control,
    name: ['resellerId', 'productIds']
  })

  const {
    options: resellers,
    isLoading: isLoadingUsers,
    onSearchChange: onResellerSearch
  } = useResellerPicker(resellerId || undefined)

  // Buscar inventário apenas do revendedor selecionado
  const { data: selectedInventoryData, isLoading: isLoadingInventory } =
    useGetInventoryById(resellerId || '')

  const selectedInventory = useMemo(() => {
    if (
      !resellerId ||
      !selectedInventoryData ||
      Array.isArray(selectedInventoryData)
    ) {
      return undefined
    }
    return selectedInventoryData
  }, [resellerId, selectedInventoryData])

  const groups = useMemo(
    () =>
      groupProductsByModel(
        selectedInventory?.products,
        selectedInventory?.productModels,
        tPicker('unknownModel')
      ),
    [selectedInventory, tPicker]
  )
  const resellerName = resellers.find((r) => r.value === resellerId)?.label

  const handleClose = () => {
    reset({ productIds: [], resellerId: '' })
    onClose()
  }

  const onSubmit = (data: ShipmentFormValues) => {
    const dto: UpdateShipmentDto = data
    if (shipment) {
      onSave(shipment.id, dto)
    }
    onClose()
    reset()
  }

  if (!shipment) {
    return null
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
      submitLabel={t('saveChanges')}
      cancelLabel={t('cancel')}
      sections={[
        {
          id: 'reseller',
          title: tCreate('sections.reseller'),
          stepLabel: t('reseller'),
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
          title: tCreate('sections.products'),
          stepLabel: t('products'),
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
                  loading={!!resellerId && isLoadingInventory}
                  disabled={
                    !resellerId || (!isLoadingInventory && groups.length === 0)
                  }
                  disabledHint={
                    resellerId ? tPicker('empty') : tCreate('pickResellerFirst')
                  }
                  title={tCreate('pickerTitle')}
                  description={
                    resellerName
                      ? tCreate('pickerDescription', { resellerName })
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
