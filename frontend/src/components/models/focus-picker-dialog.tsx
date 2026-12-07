'use client'

import { useEffect, useState } from 'react'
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
import { photoObjectPosition } from '@/lib/photo'

export type Focus = { focusX: number; focusY: number }

type FocusPickerDialogProps = {
  open: boolean
  image: { url: string; alt?: string; focusX?: number; focusY?: number }
  onSave: (focus: Focus) => void
  onClose: () => void
}

const percent = (offset: number, size: number) =>
  size > 0 ? Math.min(100, Math.max(0, Math.round((offset / size) * 100))) : 50

/**
 * Escolha do ponto de foco: a foto inteira à esquerda (clique no ponto
 * importante) e a prévia do recorte 3:4 à direita.
 */
export function FocusPickerDialog({
  open,
  image,
  onSave,
  onClose
}: FocusPickerDialogProps) {
  const t = useTranslations('CatalogAdmin.focus')
  const [focus, setFocus] = useState<Focus>({
    focusX: image.focusX ?? 50,
    focusY: image.focusY ?? 50
  })

  useEffect(() => {
    if (open)
      setFocus({ focusX: image.focusX ?? 50, focusY: image.focusY ?? 50 })
  }, [open, image.focusX, image.focusY])

  function pick(e: React.MouseEvent<HTMLElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    setFocus({
      focusX: percent(e.clientX - rect.left, rect.width),
      focusY: percent(e.clientY - rect.top, rect.height)
    })
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('hint')}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              data-testid="focus-area"
              aria-label={t('areaLabel')}
              onClick={pick}
              className="relative block cursor-crosshair"
            >
              <img
                src={image.url}
                alt={image.alt ?? ''}
                className="block max-h-72 max-w-full select-none"
                draggable={false}
              />
              <span
                aria-hidden
                className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-black/40 shadow"
                style={{ left: `${focus.focusX}%`, top: `${focus.focusY}%` }}
              />
            </button>
            <span className="text-muted-foreground text-xs">
              {t('original')}
            </span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <div className="bg-secondary/50 aspect-[3/4] w-32 overflow-hidden rounded-md border">
              <img
                data-testid="focus-preview"
                src={image.url}
                alt=""
                className="size-full object-cover"
                style={{ objectPosition: photoObjectPosition(focus) }}
              />
            </div>
            <span className="text-muted-foreground text-xs">
              {t('preview')}
            </span>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="button" onClick={() => onSave(focus)}>
            {t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
