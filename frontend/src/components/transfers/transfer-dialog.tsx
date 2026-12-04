import { useEffect, useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRightLeft, UserRound } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { UpdateTransferDto } from '@/hooks/use-transfers'
import { useGetUsers } from '@/hooks/use-users'
import { useGetInventoryById } from '@/hooks/use-inventory'
import { OwnershipTransfer } from '@/lib/api-types'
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

type TransferDialogProps = {
  isOpen: boolean
  onClose: () => void
  onSave: (id: string, dto: UpdateTransferDto) => void | Promise<void>
  transfer: OwnershipTransfer | null
}

export function TransferDialog({
  isOpen,
  onClose,
  onSave,
  transfer
}: TransferDialogProps) {
  const t = useTranslations('TransfersTable')
  const tPicker = useTranslations('Forms.picker')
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
    defaultValues: {
      productId: transfer?.productId || '',
      fromResellerId: transfer?.fromResellerId || '',
      toResellerId: transfer?.toResellerId || ''
    }
  })
  const { reset, setValue } = form

  const [fromResellerId, toResellerId] = useWatch({
    control: form.control,
    name: ['fromResellerId', 'toResellerId']
  })

  const { data: users, isLoading: isLoadingUsers } = useGetUsers()
  const resellers = useMemo(() => resellerOptions(users), [users])

  // Carrega apenas o inventário de quem doa a peça
  const { data: fromInventory, isLoading: isLoadingInventory } =
    useGetInventoryById(fromResellerId || '')

  useEffect(() => {
    reset({
      productId: transfer?.productId ?? '',
      fromResellerId: transfer?.fromResellerId ?? '',
      toResellerId: transfer?.toResellerId ?? ''
    })
  }, [transfer, reset])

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

  const handleClose = () => {
    reset({ productId: '', fromResellerId: '', toResellerId: '' })
    onClose()
  }

  const onSubmit = (data: TransferFormValues) => {
    const dto: UpdateTransferDto = data
    if (transfer) {
      onSave(transfer.id, dto)
    }
    onClose()
    reset()
  }

  if (!transfer) {
    return null
  }

  return (
    <FormShell
      variant="sheet"
      open={isOpen}
      onClose={handleClose}
      form={form}
      onSubmit={onSubmit}
      title={t('editTitle')}
      description={t('editDescription')}
      submitLabel={t('saveChanges')}
      cancelLabel={t('cancel')}
      sections={[
        {
          id: 'transfer',
          title: t('sectionWho'),
          icon: ArrowRightLeft,
          fields: ['fromResellerId', 'toResellerId', 'productId'],
          content: (
            <>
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
              </FormRow>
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
                    disabled={!fromResellerId}
                    disabledHint={t('pickDonorFirst')}
                    title={t('selectProduct')}
                    emptyText={t('noProductFound')}
                  />
                )}
              />
            </>
          )
        }
      ]}
    />
  )
}
