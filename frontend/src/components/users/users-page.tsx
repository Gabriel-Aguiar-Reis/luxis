'use client'

import { useState } from 'react'
import { KeyRound, Users } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import type { User } from '@/lib/api-types'
import {
  useDeleteUser,
  useGetUsers,
  useUpdateUserRole
} from '@/hooks/use-users'
import { useGetPasswordResetRequests } from '@/hooks/use-password-reset-requests'
import { UsersTable } from '@/components/users/users-table'
import {
  type ApprovableRole,
  UserApproveDialog,
  UserRejectDialog
} from '@/components/users/user-approval-dialogs'
import { UserEditDialog } from '@/components/users/user-edit-dialog'
import { UserStatusDialog } from '@/components/users/user-status-dialog'
import { UserProductsDialog } from '@/components/users/user-products-dialog'
import { PasswordResetRequestsTable } from '@/components/password-reset/password-reset-requests-table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { HeaderActions } from '@/components/layout/page-shell'
import { UsersKpis } from '@/components/kpi/screens/registry-kpis'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'

const EMPTY: never[] = []

type Mode = 'users' | 'passwords'

export function UsersPage() {
  const t = useTranslations('UsersUi')
  const tTable = useTranslations('UsersTable')
  const role = useAuthStore((state) => state.user?.role)
  const queryClient = useQueryClient()

  // Aprovar cadastros e pedidos de senha é só da administradora.
  const canApprove = can(role, 'update', 'user')
  const canSeePasswordResets = can(role, 'read', 'passwordReset')

  const [mode, setMode] = useState<Mode>('users')
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false)
  const [isProductsDialogOpen, setIsProductsDialogOpen] = useState(false)
  const [approval, setApproval] = useState<{
    user: User
    role: ApprovableRole
  } | null>(null)
  const [userToReject, setUserToReject] = useState<User | null>(null)

  const { data: users, isLoading, isError, refetch } = useGetUsers()
  const { data: resetRequests } = useGetPasswordResetRequests({
    enabled: canSeePasswordResets
  })
  const { mutate: changeUserRole } = useUpdateUserRole(queryClient)
  const { mutate: deleteUser } = useDeleteUser(queryClient)

  const pendingResets =
    resetRequests?.filter((request) => request.status === 'PENDING').length ?? 0
  const showPasswords = canSeePasswordResets && mode === 'passwords'

  return (
    <>
      {canSeePasswordResets && (
        <HeaderActions>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={mode}
            onValueChange={(value) => value && setMode(value as Mode)}
            aria-label={t('modeLabel')}
          >
            <ToggleGroupItem value="users" aria-label={t('modeUsers')}>
              <Users />
              <span className="hidden lg:inline">{t('modeUsers')}</span>
            </ToggleGroupItem>
            <ToggleGroupItem
              value="passwords"
              aria-label={t('modePasswords')}
              className="relative"
            >
              <KeyRound />
              <span className="hidden lg:inline">{t('modePasswords')}</span>
              {pendingResets > 0 && (
                <span className="bg-primary text-primary-foreground rounded-full px-1.5 text-[10px] leading-4 tabular">
                  {pendingResets}
                </span>
              )}
            </ToggleGroupItem>
          </ToggleGroup>
        </HeaderActions>
      )}

      {!showPasswords && <UsersKpis />}
      {!canApprove && (
        <p className="bg-muted/50 text-muted-foreground shrink-0 border-b px-4 py-2 text-xs">
          {t('readOnly')}
        </p>
      )}

      <div className="min-h-0 flex-1">
        {showPasswords ? (
          <PasswordResetRequestsTable />
        ) : isError ? (
          <div className="p-4">
            <ErrorState onRetry={() => refetch()} />
          </div>
        ) : (
          <UsersTable
            users={users ?? EMPTY}
            isLoading={isLoading}
            canManage={canApprove}
            emptyState={
              <EmptyState
                icon={Users}
                title={tTable('emptyTitle')}
                description={tTable('emptyDescription')}
              />
            }
            onApprove={(user, approvedRole) =>
              setApproval({ user, role: approvedRole })
            }
            onReject={setUserToReject}
            onEdit={(user) => {
              setSelectedUser(user)
              setIsEditDialogOpen(true)
            }}
            onToggleStatus={(user) => {
              setSelectedUser(user)
              setIsStatusDialogOpen(true)
            }}
            onViewProducts={(user) => {
              setSelectedUser(user)
              setIsProductsDialogOpen(true)
            }}
          />
        )}
      </div>

      <UserApproveDialog
        approval={approval}
        onClose={() => setApproval(null)}
        onConfirm={(user, approvedRole) => {
          changeUserRole({
            userId: user.id,
            role: approvedRole,
            status: 'ACTIVE'
          })
          setApproval(null)
        }}
      />
      <UserRejectDialog
        user={userToReject}
        onClose={() => setUserToReject(null)}
        onConfirm={(user) => {
          deleteUser(user.id)
          setUserToReject(null)
        }}
      />
      <UserEditDialog
        key={selectedUser?.id}
        user={selectedUser}
        isOpen={isEditDialogOpen}
        onClose={() => setIsEditDialogOpen(false)}
      />
      <UserStatusDialog
        user={selectedUser}
        isOpen={isStatusDialogOpen}
        onClose={() => setIsStatusDialogOpen(false)}
      />
      {selectedUser && (
        <UserProductsDialog
          userId={selectedUser.id}
          userName={`${selectedUser.name?.value ?? 'N/A'} ${selectedUser.surname?.value ?? ''}`}
          open={isProductsDialogOpen}
          onOpenChange={setIsProductsDialogOpen}
        />
      )}
    </>
  )
}
