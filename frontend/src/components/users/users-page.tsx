'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { UsersList } from '@/components/users/users-list'
import { PendingUsersList } from '@/components/users/pending-users-list'
import { PasswordResetRequestsList } from '@/components/password-reset/password-reset-requests-list'
import { Badge } from '@/components/ui/badge'
import { useGetUsers } from '@/hooks/use-users'
import { PhoneNumberUtil } from 'google-libphonenumber'
import { BusinessRulesHelp } from '@/components/business-rules/business-rules-help'
import { can } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'

export function UsersPage() {
  const t = useTranslations('UsersUi')
  const [activeTab, setActiveTab] = useState('all')
  const { data: users } = useGetUsers()
  const role = useAuthStore((state) => state.user?.role)
  const phoneUtil = PhoneNumberUtil.getInstance()

  // Aprovar cadastros e pedidos de senha é só da administradora.
  const canApprove = can(role, 'update', 'user')
  const canSeePasswordResets = can(role, 'read', 'passwordReset')
  const hasPending =
    !!users && users.filter((user) => user.status === 'PENDING').length > 0

  return (
    <div className="flex-1 space-y-4 p-4 pt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t('title')}
        </h2>
        <BusinessRulesHelp topic="users" />
      </div>
      {!canApprove && (
        <p className="bg-muted rounded-md p-3 text-sm">{t('readOnly')}</p>
      )}
      <Tabs defaultValue="all" value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="all" className="min-h-11">
            {t('tabAll')}
          </TabsTrigger>
          {canApprove && (
            <TabsTrigger value="pending" className="min-h-11">
              {t('tabPending')}{' '}
              {hasPending && (
                <Badge className="bg-badge-6 text-badge-text-6">!</Badge>
              )}
            </TabsTrigger>
          )}
          {canSeePasswordResets && (
            <TabsTrigger value="password-resets" className="min-h-11">
              {t('tabPasswords')}
            </TabsTrigger>
          )}
        </TabsList>
        <TabsContent value="all" className="mt-4">
          <UsersList phoneUtil={phoneUtil} />
        </TabsContent>
        {canApprove && (
          <TabsContent value="pending" className="mt-4">
            <PendingUsersList
              onHandleChange={() => setActiveTab('all')}
              phoneUtil={phoneUtil}
            />
          </TabsContent>
        )}
        {canSeePasswordResets && (
          <TabsContent value="password-resets" className="mt-4">
            <PasswordResetRequestsList />
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}
