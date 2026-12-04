import { useEffect, useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Gem, UserRound } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useResellerPicker } from '@/hooks/use-users'
import { useGetInventoryById } from '@/hooks/use-inventory'
import { CreateReturnDto } from '@/hooks/use-returns'
import { useAuthStore } from '@/stores/use-auth-store'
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

type ReturnFormValues = {
  resellerId: string
  items: string[]
}

export function ReturnCreateDialog({
  isOpen,
  onClose,
  onCreate
}: {
  isOpen: boolean
  onClose: () => void
  onCreate: (dto: CreateReturnDto) => void
}) {
  const t = useTranslations('ReturnCreateDialog')
  const tPicker = useTranslations('Forms.picker')
  const { currency } = useFormatters()
  const returnSchema = z.object({
    resellerId: z.string().trim().min(1, t('validation.reseller')),
    items: z.array(z.string().trim().min(1)).min(1, t('validation.products'))
  })

  const form = useForm<ReturnFormValues>({
    resolver: zodResolver(returnSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { resellerId: '', items: [] }
  })
  const { reset, setValue } = form
  const [resellerId, items = []] = useWatch({
    control: form.control,
    name: ['resellerId', 'items']
  })

  const {
    options: resellers,
    isLoading: isLoadingUsers,
    onSearchChange: onResellerSearch
  } = useResellerPicker(resellerId || undefined)

  // A revendedora devolve do próprio estoque: não precisa escolher quem é.
  // Entra como valor inicial (não conta como alteração não salva).
  const currentUser = useAuthStore((state) => state.user)
  const isReseller = currentUser?.role === 'RESELLER'
  useEffect(() => {
    if (isOpen && isReseller && currentUser?.id) {
      // `reset` (não `resetField`): o campo nem é renderizado para a revendedora.
      reset({ resellerId: currentUser.id, items: [] })
    }
  }, [isOpen, isReseller, currentUser?.id, reset])

  // Carrega apenas o inventário do revendedor selecionado
  const { data: inventory, isLoading: isLoadingInventory } =
    useGetInventoryById(resellerId || '')

  const selectedInventory = useMemo(() => {
    if (!resellerId || !inventory) return undefined
    if (Array.isArray(inventory)) return undefined
    return inventory
  }, [resellerId, inventory])

  const groups = useMemo(
    () =>
      groupProductsByModel(
        selectedInventory?.products,
        selectedInventory?.productModels,
        tPicker('unknownModel')
      ),
    [selectedInventory, tPicker]
  )
  const resellerName =
    resellers.find((r) => r.value === resellerId)?.label ??
    selectedInventory?.resellerName

  const onSubmit = (data: ReturnFormValues) => {
    const dto: CreateReturnDto = data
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
      description={isReseller ? t('descriptionReseller') : t('description')}
      submitLabel={t('createReturn')}
      cancelLabel={t('cancel')}
      footerSummary={
        items.length > 0
          ? `${tPicker('selectedCount', { count: items.length })} · ${currency(sumPrices(groups, items))}`
          : undefined
      }
      sections={[
        {
          id: 'reseller',
          title: t('sections.reseller'),
          stepLabel: t('reseller'),
          icon: UserRound,
          fields: ['resellerId'],
          // Só a administradora escolhe a revendedora.
          hidden: isReseller,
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
                  onSearchChange={onResellerSearch}
                  loading={isLoadingUsers}
                  fallbackLabel={selectedInventory?.resellerName}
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
                    resellerId ? tPicker('empty') : t('pickResellerFirst')
                  }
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
          summary: <SelectedProductsList groups={groups} value={items} />
        }
      ]}
    />
  )
}
