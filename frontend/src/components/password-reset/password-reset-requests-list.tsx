'use client'

import { useState } from 'react'
import {
  useGetPasswordResetRequests,
  useApprovePasswordResetRequest,
  useRejectPasswordResetRequest,
  usePasswordResetHelpers
} from '@/hooks/use-password-reset-requests'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Check, X, Copy, Loader2, ChevronRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { PasswordResetRequestStatus } from '@/lib/api-types'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export function PasswordResetRequestsList() {
  const t = useTranslations('UsersUi')
  const tConfirm = useTranslations('Confirm')
  const [showCompleted, setShowCompleted] = useState(false)
  const [confirmAction, setConfirmAction] = useState<{
    id: string
    name: string
    kind: 'approve' | 'reject'
  } | null>(null)
  const { data: requests, isLoading } = useGetPasswordResetRequests()
  const { mutate: approveRequest } = useApprovePasswordResetRequest()
  const { mutate: rejectRequest } = useRejectPasswordResetRequest()
  const { copyResetLink } = usePasswordResetHelpers()

  const getStatusBadge = (status: PasswordResetRequestStatus) => {
    const variants: Record<
      PasswordResetRequestStatus,
      {
        variant: 'default' | 'secondary' | 'destructive' | 'outline'
        label: string
      }
    > = {
      PENDING: {
        variant: 'outline',
        label: 'Pendente'
      },
      APPROVED: {
        variant: 'default',
        label: 'Aprovada'
      },
      REJECTED: {
        variant: 'destructive',
        label: 'Rejeitada'
      },
      COMPLETED: {
        variant: 'secondary',
        label: 'Concluída'
      }
    }

    return (
      <Badge variant={variants[status].variant}>{variants[status].label}</Badge>
    )
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (!requests || requests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 p-8 text-center">
        <p className="font-medium">{t('passwordsEmpty')}</p>
        <p className="text-muted-foreground max-w-md text-sm">
          {t('passwordsHelp')}
        </p>
      </div>
    )
  }

  // Filtrar solicitações
  const activeRequests = requests.filter((req) => req.status !== 'COMPLETED')
  const completedRequests = requests.filter((req) => req.status === 'COMPLETED')

  const displayedRequests = showCompleted ? requests : activeRequests

  return (
    <div className="space-y-4">
      <p className="bg-muted rounded-md p-3 text-sm">{t('passwordsHelp')}</p>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {displayedRequests.map((request, index) => (
          <Card key={`${request.id}-${index}`}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <CardTitle className="text-base">{request.username}</CardTitle>
                {getStatusBadge(request.status)}
              </div>
              <CardDescription>Permitir redefinição de senha</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1 text-sm">
                <p className="text-muted-foreground">
                  <span className="font-medium">Email:</span>{' '}
                  {request.email?.value ?? 'N/A'}
                </p>
                <p className="text-muted-foreground">
                  <span className="font-medium">Telefone:</span>{' '}
                  {request.phone?.value ?? 'N/A'}
                </p>
                <p className="text-muted-foreground">
                  <span className="font-medium">Data:</span>{' '}
                  {format(
                    new Date(request.createdAt),
                    "dd/MM/yyyy 'às' HH:mm",
                    {
                      locale: ptBR
                    }
                  )}
                </p>
              </div>

              {request.status === 'APPROVED' && (
                <div className="space-y-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-11 w-full"
                    onClick={() => copyResetLink(request.token)}
                  >
                    <Copy className="mr-2 h-4 w-4" />
                    {t('copyLink')}
                  </Button>
                </div>
              )}

              {request.status === 'PENDING' && (
                <div className="flex gap-2">
                  <Button
                    variant="default"
                    size="sm"
                    className="min-h-11 flex-1"
                    onClick={() =>
                      setConfirmAction({
                        id: request.id,
                        name: request.username,
                        kind: 'approve'
                      })
                    }
                  >
                    <Check className="mr-2 h-4 w-4" />
                    {t('approve')}
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    className="min-h-11 flex-1"
                    onClick={() =>
                      setConfirmAction({
                        id: request.id,
                        name: request.username,
                        kind: 'reject'
                      })
                    }
                  >
                    <X className="mr-2 h-4 w-4" />
                    {t('reject')}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {!showCompleted && completedRequests.length > 0 && (
        <Button
          variant="ghost"
          className="text-muted-foreground hover:text-foreground w-full justify-between"
          onClick={() => setShowCompleted(true)}
        >
          <span>
            Mostrar {completedRequests.length} redefiniç
            {completedRequests.length > 1 ? 'ões' : 'ão'} concluída
            {completedRequests.length > 1 ? 's' : ''}
          </span>
          <ChevronRight className="h-4 w-4" />
        </Button>
      )}

      {showCompleted && completedRequests.length > 0 && (
        <Button
          variant="ghost"
          className="text-muted-foreground hover:text-foreground w-full justify-between"
          onClick={() => setShowCompleted(false)}
        >
          <span>
            Ocultar {completedRequests.length} redefiniç
            {completedRequests.length > 1 ? 'ões' : 'ão'} concluída
            {completedRequests.length > 1 ? 's' : ''}
          </span>
          <ChevronRight className="h-4 w-4 rotate-90" />
        </Button>
      )}

      <AlertDialog
        open={confirmAction !== null}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.kind === 'approve'
                ? tConfirm('passwordApproveTitle')
                : tConfirm('passwordRejectTitle')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.kind === 'approve'
                ? tConfirm('passwordApproveDescription', {
                    name: confirmAction.name
                  })
                : tConfirm('passwordRejectDescription', {
                    name: confirmAction?.name ?? ''
                  })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() => setConfirmAction(null)}
            >
              {tConfirm('back')}
            </Button>
            <Button
              variant={
                confirmAction?.kind === 'reject' ? 'destructive' : 'default'
              }
              className="min-h-11"
              onClick={() => {
                if (confirmAction?.kind === 'approve') {
                  approveRequest(confirmAction.id)
                } else if (confirmAction) {
                  rejectRequest(confirmAction.id)
                }
                setConfirmAction(null)
              }}
            >
              {confirmAction?.kind === 'approve'
                ? tConfirm('approve')
                : tConfirm('reject')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
