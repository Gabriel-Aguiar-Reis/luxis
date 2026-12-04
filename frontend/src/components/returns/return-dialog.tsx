import { useEffect, useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Gem, UserRound } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useGetUsers } from '@/hooks/use-users'
import { useGetInventoryById } from '@/hooks/use-inventory'
import { GetOneReturnResponse, UpdateReturnDto } from '@/hooks/use-returns'
import {
  FormCombobox,
  FormField,
  FormShell,
  FormSummary,
  ProductPicker,
  SelectedProductsList,
  groupProductsByModel,
  resellerOptions
} from '@/components/form'

type ReturnFormValues = {
  resellerId: string
  items: string[]
}

type ReturnDialogProps = {
  isOpen: boolean
  onClose: () => void
  onSave: (id: string, dto: UpdateReturnDto) => void | Promise<void>
  ret: GetOneReturnResponse | null
}

export function ReturnDialog({
  isOpen,
  onClose,
  onSave,
  ret
}: ReturnDialogProps) {
  const t = useTranslations('ReturnDialog')
  const tCreate = useTranslations('ReturnCreateDialog')
  const tPicker = useTranslations('Forms.picker')
  const returnSchema = z.object({
    resellerId: z.string().trim().min(1, tCreate('validation.reseller')),
    items: z
      .array(z.string().trim().min(1))
      .min(1, tCreate('validation.products'))
  })

  const form = useForm<ReturnFormValues>({
    resolver: zodResolver(returnSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      items: ret?.products.map((p) => p.productId) || [],
      resellerId: ret?.resellerId || ''
    }
  })
  const { reset, setValue } = form

  const { data: users, isLoading: isLoadingUsers } = useGetUsers()
  const resellers = useMemo(() => resellerOptions(users), [users])

  useEffect(() => {
    reset({
      items: ret?.products.map((p) => p.productId) ?? [],
      resellerId: ret?.resellerId ?? ''
    })
  }, [ret, reset])

  const [resellerId, items = []] = useWatch({
    control: form.control,
    name: ['resellerId', 'items']
  })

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
    reset({ items: [], resellerId: '' })
    onClose()
  }

  const onSubmit = (data: ReturnFormValues) => {
    const dto: UpdateReturnDto = data
    if (ret) {
      onSave(ret.id, dto)
    }
    onClose()
    reset()
  }

  if (!ret) {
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
                    setValue('items', [], { shouldValidate: false })
                  }}
                  icon={UserRound}
                  options={resellers}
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
          fields: ['items'],
          content: (
            <FormField
              control={form.control}
              name="items"
              label={t('products')}
              required
              render={({ field }) => (
                <ProductPicker
                  {...field}
                  onChange={(ids) =>
                    setValue('items', ids, {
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
          summary: <SelectedProductsList groups={groups} value={items} />
        }
      ]}
    />
  )
}
