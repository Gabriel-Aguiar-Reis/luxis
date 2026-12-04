'use client'

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useQueryClient } from '@tanstack/react-query'
import { FormChoiceGroup, FormField, FormShell } from '@/components/form'
import { useUpdateUserRole } from '@/hooks/use-users'
import type { User } from '@/lib/api-types'

type UserRole = User['role']

type UserDialogProps = {
  user: User | null
  isOpen: boolean
  onClose: () => void
}

const ROLE_HINTS: Partial<Record<UserRole, string>> = {
  ADMIN: 'Administradores têm acesso completo ao sistema.',
  RESELLER: 'Revendedoras gerenciam o próprio estoque, clientes e vendas.',
  ASSISTANT:
    'O suporte consulta tudo e edita modelos e produtos, mas não cria lotes, romaneios nem vendas.'
}

export function UserEditDialog({ user, isOpen, onClose }: UserDialogProps) {
  const form = useForm<{ role: UserRole }>({
    defaultValues: { role: user?.role || 'RESELLER' }
  })
  const { mutate: updateUserRole } = useUpdateUserRole(useQueryClient())

  useEffect(() => {
    form.reset({ role: user?.role || 'RESELLER' })
  }, [user, form])

  const role = form.watch('role')

  return (
    <FormShell
      variant="sheet"
      open={isOpen}
      onClose={onClose}
      form={form}
      onSubmit={(values) => {
        if (!user) return
        updateUserRole({
          userId: user.id,
          role: values.role,
          status: user.status
        })
        onClose()
      }}
      title="Editar função do usuário"
      description={`Altere a função do usuário ${user?.name?.value ?? 'N/A'} ${user?.surname?.value ?? ''}.`}
      submitLabel="Salvar alterações"
      cancelLabel="Cancelar"
      sections={[
        {
          id: 'role',
          title: 'Função',
          fields: ['role'],
          content: (
            <FormField
              control={form.control}
              name="role"
              label="Função"
              hint={ROLE_HINTS[role]}
              render={({ field }) => (
                <FormChoiceGroup
                  {...field}
                  options={[
                    { value: 'ADMIN', label: 'Administradora' },
                    { value: 'RESELLER', label: 'Revendedora' },
                    { value: 'ASSISTANT', label: 'Suporte' }
                  ]}
                />
              )}
            />
          )
        }
      ]}
    />
  )
}
