'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'

/** A revendedora conta, em poucas palavras, o que está errado numa devolução feita. */
export function ReturnContestDialog({
  isOpen,
  code,
  busy,
  onClose,
  onSubmit
}: {
  isOpen: boolean
  code: string
  busy?: boolean
  onClose: () => void
  onSubmit: (reason: string) => void
}) {
  const t = useTranslations('ReturnContest')
  const [reason, setReason] = useState('')
  const valid = reason.trim().length >= 3

  const close = () => {
    setReason('')
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title', { code })}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <Textarea
          value={reason}
          maxLength={500}
          placeholder={t('placeholder')}
          onChange={(event) => setReason(event.target.value)}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={close}>
            {t('back')}
          </Button>
          <Button
            type="button"
            disabled={!valid || busy}
            onClick={() => {
              onSubmit(reason.trim())
              close()
            }}
          >
            {t('send')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
