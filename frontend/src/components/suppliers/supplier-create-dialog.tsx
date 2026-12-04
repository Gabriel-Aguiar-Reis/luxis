import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { FormShell } from '@/components/form'
import type { CreateSupplierDto } from '@/hooks/use-suppliers'
import {
  SupplierFields,
  type SupplierFormValues,
  supplierSchema
} from '@/components/suppliers/supplier-form'

export function SupplierCreateDialog({
  isOpen,
  onClose,
  onCreate
}: {
  isOpen: boolean
  onClose: () => void
  onCreate: (dto: CreateSupplierDto) => void
}) {
  const form = useForm<SupplierFormValues>({
    resolver: zodResolver(supplierSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { name: '', phone: '' }
  })

  const handleClose = () => {
    form.reset()
    onClose()
  }

  return (
    <FormShell
      variant="sheet"
      open={isOpen}
      onClose={handleClose}
      form={form}
      onSubmit={(data) => {
        onCreate(data)
        handleClose()
      }}
      title="Novo fornecedor"
      description="Preencha os detalhes do novo fornecedor."
      submitLabel="Criar fornecedor"
      cancelLabel="Cancelar"
      sections={[
        {
          id: 'supplier',
          title: 'Dados do fornecedor',
          fields: ['name', 'phone'],
          content: <SupplierFields form={form} />
        }
      ]}
    />
  )
}
