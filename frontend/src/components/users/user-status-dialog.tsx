import {
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription
} from '@/components/ui/alert-dialog'
import { User } from '@/lib/api-types'
import { Button } from '@/components/ui/button'
import { useUpdateUserStatus } from '@/hooks/use-users'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

interface UserStatusDialogProps {
  user: User | null
  isOpen: boolean
  onClose: () => void
}

export function UserStatusDialog({
  user,
  isOpen,
  onClose
}: UserStatusDialogProps) {
  const t = useTranslations('UsersUi')
  const { mutate: updateUserStatus } = useUpdateUserStatus(useQueryClient())
  const isActive = user?.status === 'ACTIVE'
  const fullName =
    `${user?.name?.value ?? 'N/A'} ${user?.surname?.value ?? ''}`.trim()

  const handleChange = () => {
    if (!user) return
    updateUserStatus({
      userId: user.id,
      status: user.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE'
    })
    onClose()
  }
  return (
    <AlertDialog open={isOpen} onOpenChange={onClose}>
      <AlertDialogContent className="max-w-[95vw] sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-base sm:text-lg">
            {isActive
              ? t('statusDialogDisableTitle')
              : t('statusDialogActivateTitle')}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-xs sm:text-sm">
            {isActive
              ? t('statusDialogDisable', { name: fullName })
              : t('statusDialogActivate', { name: fullName })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col gap-2 sm:flex-row sm:gap-0">
          <Button
            variant="outline"
            onClick={onClose}
            className="min-h-11 w-full text-xs sm:w-auto sm:text-sm"
          >
            Cancelar
          </Button>
          <Button
            variant="destructive"
            onClick={handleChange}
            className="min-h-11 w-full text-xs sm:w-auto sm:text-sm"
          >
            Confirmar
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
