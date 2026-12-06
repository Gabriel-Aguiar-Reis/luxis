'use client'

import { useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useId, useRef } from 'react'
import { cn } from './cn'

// Gaveta modal sobre o <dialog> nativo: showModal() dá o foco preso, o Esc e o
// fundo inerte sem dependência. Painel à direita a partir de md; folha que sobe
// do rodapé no celular. O estado é do pai (`open`/`onClose`).
export function Drawer({
  open,
  onClose,
  title,
  children,
  className
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  className?: string
}) {
  const t = useTranslations('Common')
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const opener = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const openRef = useRef(open)
  openRef.current = open

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      opener.current = document.activeElement as HTMLElement | null
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  // Sem rolagem da página por trás enquanto aberto.
  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  // Fechou (por `open=false`, desmontagem ou fechamento nativo): devolve o foco.
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const restore = () => {
      // StrictMode (dev) fecha e reabre no mesmo tick: o evento close chega tarde.
      if (dialog.open) return
      const target = opener.current
      opener.current = null
      if (target?.isConnected) target.focus()
    }
    dialog.addEventListener('close', restore)
    return () => {
      dialog.removeEventListener('close', restore)
      if (dialog.open) dialog.close()
      restore()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="drawer m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 text-text backdrop:bg-transparent"
      onCancel={(event) => {
        event.preventDefault()
        onCloseRef.current()
      }}
      // Fechamento nativo (sem passar pelo pai); o close() do próprio efeito não conta.
      onClose={(event) => {
        if (openRef.current && !event.currentTarget.open) onCloseRef.current()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCloseRef.current()
      }}
    >
      <div
        className={cn(
          'drawer-panel absolute inset-x-0 bottom-0 flex max-h-[90dvh] flex-col rounded-t-lg bg-background shadow-drawer',
          'md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-full md:max-w-md md:rounded-none',
          className
        )}
      >
        <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-2 sm:px-6">
          <h2 id={titleId} className="text-2xl font-semibold text-primary">
            {title}
          </h2>
          <button
            type="button"
            aria-label={t('close')}
            onClick={() => onCloseRef.current()}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-text hover:bg-secondary/60"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {children}
        </div>
      </div>
    </dialog>
  )
}
