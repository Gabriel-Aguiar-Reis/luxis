'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { format, parseISO } from 'date-fns'
import { enUS, ptBR } from 'date-fns/locale'
import { useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import {
  useResolveReturnContestation,
  useReturnContestations
} from '@/hooks/use-returns'

/** Fila de contestações: a administradora resolve; a revendedora acompanha as dela. */
export function ReturnContestationsDialog({
  isOpen,
  isAdmin,
  onClose
}: {
  isOpen: boolean
  isAdmin: boolean
  onClose: () => void
}) {
  const t = useTranslations('ReturnContestations')
  const locale = useLocale()
  const queryClient = useQueryClient()
  const { data } = useReturnContestations(isOpen)
  const { mutate: resolve, isPending } =
    useResolveReturnContestation(queryClient)
  const [resolving, setResolving] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const items = data ?? []

  const date = (value: string) =>
    format(parseISO(value), 'P', { locale: locale === 'en' ? enUS : ptBR })

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            {isAdmin ? t('descriptionAdmin') : t('descriptionReseller')}
          </DialogDescription>
        </DialogHeader>
        {items.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-sm">
            {t('empty')}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {items.map((item) => (
              <li key={item.id} className="rounded-md border p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    {isAdmin ? item.resellerName : t('return')} #
                    {item.returnId.slice(0, 8)}
                  </span>
                  <Badge
                    variant={item.status === 'OPEN' ? 'default' : 'secondary'}
                  >
                    {t(`status.${item.status}`)}
                  </Badge>
                </div>
                <p className="mt-2">{item.reason}</p>
                <p className="text-muted-foreground mt-1 text-xs">
                  {date(item.createdAt)}
                </p>
                {item.resolutionNote && (
                  <p className="text-muted-foreground mt-2 text-xs">
                    {t('note', { note: item.resolutionNote })}
                  </p>
                )}
                {isAdmin && item.status === 'OPEN' && (
                  <div className="mt-3 flex flex-col gap-2">
                    {resolving === item.id ? (
                      <>
                        <Textarea
                          value={note}
                          maxLength={500}
                          placeholder={t('notePlaceholder')}
                          onChange={(event) => setNote(event.target.value)}
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setResolving(null)}
                          >
                            {t('back')}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={isPending}
                            onClick={() => {
                              resolve(item.id, note)
                              setResolving(null)
                              setNote('')
                            }}
                          >
                            {t('confirmResolve')}
                          </Button>
                        </div>
                      </>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="self-end"
                        onClick={() => {
                          setResolving(item.id)
                          setNote('')
                        }}
                      >
                        {t('resolve')}
                      </Button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
