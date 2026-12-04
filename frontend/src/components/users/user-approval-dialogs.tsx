'use client'

import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import type { User } from '@/lib/api-types'

export type ApprovableRole = 'RESELLER' | 'ASSISTANT' | 'ADMIN'

export const APPROVABLE_ROLES: ApprovableRole[] = [
  'RESELLER',
  'ASSISTANT',
  'ADMIN'
]

export function userFullName(user: User) {
  return (
    [user.name?.value, user.surname?.value].filter(Boolean).join(' ') ||
    user.email?.value ||
    'N/A'
  )
}

export function UserApproveDialog({
  approval,
  onClose,
  onConfirm
}: {
  approval: { user: User; role: ApprovableRole } | null
  onClose: () => void
  onConfirm: (user: User, role: ApprovableRole) => void
}) {
  const t = useTranslations('Confirm')
  const roleLabel: Record<ApprovableRole, string> = {
    RESELLER: t('roleReseller'),
    ASSISTANT: t('roleAssistant'),
    ADMIN: t('roleAdmin')
  }

  return (
    <AlertDialog
      open={approval !== null}
      onOpenChange={(open) => !open && onClose()}
    >
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {approval
              ? t('userApproveTitle', {
                  name: userFullName(approval.user),
                  role: roleLabel[approval.role]
                })
              : ''}
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-3">
            <span className="block">{t('userApproveDescription')}</span>
            <span className="text-foreground block text-xs font-semibold">
              {t('roleExplainTitle')}
            </span>
            {APPROVABLE_ROLES.map((role) => (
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
            ))}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="outline" className="min-h-11" onClick={onClose}>
            {t('back')}
          </Button>
          <Button
            className="min-h-11"
            onClick={() => approval && onConfirm(approval.user, approval.role)}
          >
            {approval
              ? t('userApproveYes', { role: roleLabel[approval.role] })
              : ''}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function UserRejectDialog({
  user,
  onClose,
  onConfirm
}: {
  user: User | null
  onClose: () => void
  onConfirm: (user: User) => void
}) {
  const t = useTranslations('UsersTable')
  const tConfirm = useTranslations('Confirm')

  return (
    <AlertDialog
      open={user !== null}
      onOpenChange={(open) => !open && onClose()}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('rejectTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {user ? t('rejectDescription', { name: userFullName(user) }) : ''}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="outline" className="min-h-11" onClick={onClose}>
            {tConfirm('cancel')}
          </Button>
          <Button
            variant="destructive"
            className="min-h-11"
            onClick={() => user && onConfirm(user)}
          >
            {t('rejectConfirm')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
