import { useEffect, useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRightLeft, UserRound } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { CreateTransferDto } from '@/hooks/use-transfers'
import { useGetUsers } from '@/hooks/use-users'
import { useGetInventoryById } from '@/hooks/use-inventory'
import { useAuthStore } from '@/stores/use-auth-store'
import {
  FormCombobox,
  FormField,
  FormRow,
  FormShell,
  ProductPicker,
  groupProductsByModel,
  resellerOptions
} from '@/components/form'

type TransferFormValues = {
  productId: string
  fromResellerId: string
  toResellerId: string
}

export function TransferCreateDialog({
  isOpen,
  onClose,
  onCreate
}: {
  isOpen: boolean
  onClose: () => void
  onCreate: (dto: CreateTransferDto) => void
}) {
  const t = useTranslations('TransfersTable')
  const tPicker = useTranslations('Forms.picker')
  const currentUser = useAuthStore((state) => state.user)
  // A revendedora sempre transfere do próprio estoque: não escolhe "doador".
  const isReseller = currentUser?.role === 'RESELLER'

  const transferSchema = useMemo(
    () =>
      z
        .object({
          productId: z.string().trim().min(1, t('errProduct')),
          fromResellerId: z.string().trim().min(1, t('errDonor')),
          toResellerId: z.string().trim().min(1, t('errReceiver'))
        })
        .refine((data) => data.fromResellerId !== data.toResellerId, {
          path: ['toResellerId'],
          message: t('errSame')
        }),
    [t]
  )

  const form = useForm<TransferFormValues>({
    resolver: zodResolver(transferSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { productId: '', fromResellerId: '', toResellerId: '' }
  })
  const { reset, setValue } = form

  // Origem da revendedora = ela mesma; entra como valor inicial.
  useEffect(() => {
    if (isOpen && isReseller && currentUser?.id) {
      // `reset` (não `resetField`): o campo nem é renderizado para a revendedora.
      reset({
        productId: '',
        fromResellerId: currentUser.id,
        toResellerId: ''
      })
    }
  }, [isOpen, isReseller, currentUser?.id, reset])

  const [fromResellerId, toResellerId] = useWatch({
    control: form.control,
    name: ['fromResellerId', 'toResellerId']
  })

  const { data: users, isLoading: isLoadingUsers } = useGetUsers()
  const resellers = useMemo(() => resellerOptions(users), [users])

  // Carrega apenas o inventário de quem doa a peça
  const { data: fromInventory, isLoading: isLoadingInventory } =
    useGetInventoryById(fromResellerId || '')

  const selectedInventory = useMemo(() => {
    if (!fromResellerId || !fromInventory) return undefined
    if (Array.isArray(fromInventory)) return undefined
    return fromInventory
  }, [fromResellerId, fromInventory])

  const groups = useMemo(
    () =>
      groupProductsByModel(
        selectedInventory?.products,
        selectedInventory?.productModels,
        tPicker('unknownModel')
      ),
    [selectedInventory, tPicker]
  )
  const receivers = useMemo(
    () => resellers.filter((r) => r.value !== fromResellerId),
    [resellers, fromResellerId]
  )
  const noStock =
    !!fromResellerId &&
    !!selectedInventory &&
    !isLoadingInventory &&
    groups.length === 0

  const onSubmit = (data: TransferFormValues) => {
    // O backend usa o usuário logado como origem quando é revendedora.
    const dto: CreateTransferDto = isReseller
      ? { productId: data.productId, toResellerId: data.toResellerId }
      : data
    onCreate(dto)
    onClose()
    reset()
  }

  const handleClose = () => {
    reset()
    onClose()
  }

  const productField = (
    <FormField
      control={form.control}
      name="productId"
      label={t('product')}
      required
      render={({ field }) => (
        <ProductPicker
          name={field.name}
          ref={field.ref}
          onBlur={field.onBlur}
          single
          value={field.value ? [field.value] : []}
          onChange={(ids) => field.onChange(ids[0] ?? '')}
          groups={groups}
          loading={!!fromResellerId && isLoadingInventory}
          disabled={!fromResellerId || noStock}
          disabledHint={
            !fromResellerId ? t('pickDonorFirst') : t('noStockHint')
          }
          title={t('selectProduct')}
          emptyText={t('noProductFound')}
        />
      )}
    />
  )

  const receiverField = (
    <FormField
      control={form.control}
      name="toResellerId"
      label={t('receiver')}
      required
      render={({ field }) => (
        <FormCombobox
          {...field}
          icon={UserRound}
          options={receivers}
          loading={isLoadingUsers}
          placeholder={t('selectReceiver')}
          searchPlaceholder={t('searchReceiver')}
          emptyText={t('noReceiverFound')}
        />
      )}
    />
  )

  return (
    <FormShell
      variant="sheet"
      open={isOpen}
      onClose={handleClose}
      form={form}
      onSubmit={onSubmit}
      title={t('createTitle')}
      description={
        isReseller ? t('createDescription') : t('createDescriptionAdmin')
      }
      submitLabel={t('create')}
      cancelLabel={t('cancel')}
      sections={[
        {
          id: 'transfer',
          title: t('sectionWho'),
          icon: ArrowRightLeft,
          fields: ['fromResellerId', 'toResellerId', 'productId'],
          content: (
            <>
              {isReseller ? (
                receiverField
              ) : (
                <FormRow>
                  <FormField
                    control={form.control}
                    name="fromResellerId"
                    label={t('donor')}
                    required
                    render={({ field }) => (
                      <FormCombobox
                        {...field}
                        onChange={(value) => {
                          field.onChange(value)
                          if (value === toResellerId) {
                            setValue('toResellerId', '')
                          }
                          setValue('productId', '')
                        }}
                        icon={UserRound}
                        options={resellers}
                        loading={isLoadingUsers}
                        fallbackLabel={selectedInventory?.resellerName}
                        placeholder={t('selectDonor')}
                        searchPlaceholder={t('searchDonor')}
                        emptyText={t('noDonorFound')}
                      />
                    )}
                  />
                  {receiverField}
                </FormRow>
              )}
              {productField}
            </>
          )
        }
      ]}
    />
  )
}
