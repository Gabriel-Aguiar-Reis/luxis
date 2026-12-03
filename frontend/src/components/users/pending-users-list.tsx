'use client'

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { PhoneNumberUtil } from 'google-libphonenumber'
import { Check } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  useGetPendingUsers,
  useUpdateUserRole,
  useDeleteUser
} from '@/hooks/use-users'
import { User } from '@/lib/api-types'

type ApprovableRole = 'RESELLER' | 'ASSISTANT' | 'ADMIN'

interface PendingUsersListProps {
  onHandleChange: () => void
  phoneUtil: PhoneNumberUtil
}

export function PendingUsersList({
  onHandleChange,
  phoneUtil
}: PendingUsersListProps) {
  const t = useTranslations('Confirm')
  const { data: users, isLoading } = useGetPendingUsers()
  const { mutate: changeUserRole } = useUpdateUserRole(useQueryClient())
  const { mutate: deleteUser } = useDeleteUser(useQueryClient())

  const [userToDelete, setUserToDelete] = useState<string | null>(null)
  const [approval, setApproval] = useState<{
    user: User
    role: ApprovableRole
  } | null>(null)

  const roleLabel: Record<ApprovableRole, string> = {
    RESELLER: t('roleReseller'),
    ASSISTANT: t('roleAssistant'),
    ADMIN: t('roleAdmin')
  }

  const fullName = (user: User) =>
    [user.name?.value, user.surname?.value].filter(Boolean).join(' ') ||
    user.email?.value ||
    'N/A'

  const confirmApproval = () => {
    if (!approval) return
    changeUserRole({
      userId: approval.user.id,
      role: approval.role,
      status: 'ACTIVE'
    })
    setApproval(null)
    onHandleChange()
  }

  const confirmDeleteUser = () => {
    if (userToDelete) {
      deleteUser(userToDelete)
      onHandleChange()
      setUserToDelete(null)
    }
  }

  const pending = users?.filter((user) => user.status === 'PENDING') ?? []

  if (!isLoading && pending.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Aprovações pendentes</CardTitle>
          <CardDescription>
            Não há novas usuárias aguardando aprovação no momento.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex h-[200px] flex-col items-center justify-center rounded-md border border-dashed p-8 text-center">
            <div className="bg-primary/10 flex h-12 w-12 items-center justify-center rounded-full">
              <Check className="text-primary h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-semibold">
              Nenhuma aprovação pendente
            </h3>
            <p className="text-muted-foreground mt-2 text-sm">
              Quando alguém se cadastrar, aparece aqui para você aprovar.
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>Aprovações pendentes</CardTitle>
        <CardDescription>
          Aprove ou rejeite quem se cadastrou. Ao aprovar, escolha o papel.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex h-[400px] w-full items-center justify-center">
            <div className="border-primary h-8 w-8 animate-spin rounded-full border-2 border-t-transparent"></div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-32">Nome</TableHead>
                  <TableHead className="min-w-40">Email</TableHead>
                  <TableHead className="min-w-32">Telefone</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pending.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      {user.name?.value ?? 'N/A'}
                    </TableCell>
                    <TableCell>{user.email?.value ?? 'N/A'}</TableCell>
                    <TableCell>
                      {user.phone?.value
                        ? phoneUtil.formatInOriginalFormat(
                            phoneUtil.parseAndKeepRawInput(
                              user.phone.value,
                              'BR'
                            )
                          )
                        : 'N/A'}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="min-h-11"
                          >
                            Ações
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Aprovar como</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          {(
                            [
                              'RESELLER',
                              'ASSISTANT',
                              'ADMIN'
                            ] as ApprovableRole[]
                          ).map((role) => (
                            <DropdownMenuItem
                              key={role}
                              className="min-h-11"
                              onClick={() => setApproval({ user, role })}
                            >
                              {roleLabel[role]}
                            </DropdownMenuItem>
                          ))}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setUserToDelete(user.id)}
                            className="min-h-11 text-red-600"
                          >
                            Rejeitar (excluir)
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <AlertDialog
        open={approval !== null}
        onOpenChange={(open) => !open && setApproval(null)}
      >
        <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {approval
                ? t('userApproveTitle', {
                    name: fullName(approval.user),
                    role: roleLabel[approval.role]
                  })
                : ''}
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3">
              <span className="block">{t('userApproveDescription')}</span>
              <span className="text-foreground block text-xs font-semibold">
                {t('roleExplainTitle')}
              </span>
              {(['RESELLER', 'ASSISTANT', 'ADMIN'] as ApprovableRole[]).map(
                (role) => (
                  <span
                    key={role}
                    className={`block rounded-md border p-2 text-xs ${
                      approval?.role === role
                        ? 'border-primary bg-primary/5 text-foreground'
                        : ''
                    }`}
                  >
                    {t(`roleExplain.${role}`)}
                  </span>
                )
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() => setApproval(null)}
            >
              {t('back')}
            </Button>
            <Button className="min-h-11" onClick={confirmApproval}>
              {approval
                ? t('userApproveYes', { role: roleLabel[approval.role] })
                : ''}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={userToDelete !== null}
        onOpenChange={(open) => !open && setUserToDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar exclusão</DialogTitle>
            <DialogDescription>
              Tem certeza que deseja rejeitar este cadastro? A pessoa será
              excluída e esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() => setUserToDelete(null)}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              className="min-h-11"
              onClick={confirmDeleteUser}
            >
              Excluir cadastro
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
