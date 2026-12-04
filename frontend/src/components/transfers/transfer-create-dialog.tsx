import { useEffect, useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRightLeft, UserRound } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { OwnershipTransferWithSerialDto } from '@/api/model'
import { CreateTransferDto } from '@/hooks/use-transfers'
import { useResellerPicker } from '@/hooks/use-users'
import { useGetInventoryById } from '@/hooks/use-inventory'
import { useAuthStore } from '@/stores/use-auth-store'
import {
  FormCombobox,
  FormField,
  FormRow,
  FormShell,
  ProductPicker,
  groupProductsByModel
} from '@/components/form'

type TransferFormValues = {
  productIds: string[]
  fromResellerId: string
  toResellerId: string
}

export function TransferCreateDialog({
  isOpen,
  onClose,
  onCreate,
  correction
}: {
  isOpen: boolean
  onClose: () => void
  onCreate: (dto: CreateTransferDto) => void
  /** Transferência concluída que esta nova corrige (a volta das peças erradas). */
  correction?: OwnershipTransferWithSerialDto | null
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
          productIds: z.array(z.string()).min(1, t('errProduct')),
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
    defaultValues: { productIds: [], fromResellerId: '', toResellerId: '' }
  })
  const { reset, setValue } = form

  // Origem da revendedora = ela mesma; entra como valor inicial.
  useEffect(() => {
    if (isOpen && isReseller && currentUser?.id) {
      // `reset` (não `resetField`): o campo nem é renderizado para a revendedora.
      reset({
        productIds: [],
        fromResellerId: currentUser.id,
        // na correção, as peças voltam para quem as transferiu
        toResellerId: correction?.fromResellerId ?? ''
      })
    }
  }, [isOpen, isReseller, currentUser?.id, correction?.fromResellerId, reset])

  const [fromResellerId, toResellerId] = useWatch({
    control: form.control,
    name: ['fromResellerId', 'toResellerId']
  })

  const {
    options: resellers,
    isLoading: isLoadingUsers,
    onSearchChange: onDonorSearch
  } = useResellerPicker(fromResellerId || undefined)
  const { options: receiverPool, onSearchChange: onReceiverSearch } =
    useResellerPicker(toResellerId || undefined)

  // Carrega apenas o inventário de quem doa a peça
  const { data: fromInventory, isLoading: isLoadingInventory } =
    useGetInventoryById(fromResellerId || '')

  const selectedInventory = useMemo(() => {
    if (!fromResellerId || !fromInventory) return undefined
    if (Array.isArray(fromInventory)) return undefined
    return fromInventory
  }, [fromResellerId, fromInventory])

  // Na correção só valem as peças recebidas (e já transferidas) no registro original.
  const correctable = useMemo(
    () =>
      correction
        ? new Set(
            correction.products
              .filter((p) => p.status === 'DONE')
              .map((p) => p.productId)
          )
        : null,
    [correction]
  )

  const groups = useMemo(
    () =>
      groupProductsByModel(
        correctable
          ? selectedInventory?.products?.filter((p) => correctable.has(p.id))
          : selectedInventory?.products,
        selectedInventory?.productModels,
        tPicker('unknownModel')
      ),
    [selectedInventory, tPicker, correctable]
  )
  const receivers = useMemo(
    () => receiverPool.filter((r) => r.value !== fromResellerId),
    [receiverPool, fromResellerId]
  )
  const noStock =
    !!fromResellerId &&
    !!selectedInventory &&
    !isLoadingInventory &&
    groups.length === 0

  const onSubmit = (data: TransferFormValues) => {
    // O backend usa o usuário logado como origem quando é revendedora.
    const dto: CreateTransferDto = {
      productIds: data.productIds,
      toResellerId: data.toResellerId,
      ...(isReseller ? {} : { fromResellerId: data.fromResellerId }),
      ...(correction ? { correctsId: correction.id } : {})
    }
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
      name="productIds"
      label={t('product')}
      required
      render={({ field }) => (
        <ProductPicker
          name={field.name}
          ref={field.ref}
          onBlur={field.onBlur}
          value={field.value}
          onChange={field.onChange}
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

  const receiverField = correction ? null : (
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
          onSearchChange={onReceiverSearch}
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
      title={correction ? t('correctTitle') : t('createTitle')}
      description={
        correction
          ? `${t('correctDescription', { name: correction.fromResellerName })} ${t('correctPiecesHint')}`
          : isReseller
            ? t('createDescription')
            : t('createDescriptionAdmin')
      }
      submitLabel={t('create')}
      cancelLabel={t('cancel')}
      sections={[
        {
          id: 'transfer',
          title: t('sectionWho'),
          icon: ArrowRightLeft,
          fields: ['fromResellerId', 'toResellerId', 'productIds'],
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
                          setValue('productIds', [])
                        }}
                        icon={UserRound}
                        options={resellers}
                        onSearchChange={onDonorSearch}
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
