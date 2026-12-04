'use client'

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState
} from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeft,
  Bell,
  ChevronRight,
  CircleQuestionMark,
  type LucideIcon,
  MoreHorizontal
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { PageArea } from '@/components/layout/page-index'
import {
  BusinessRulesDialog,
  type BusinessRulesTopic
} from '@/components/business-rules/business-rules-help'
import {
  NotificationsPanel,
  useNotificationCenter
} from '@/components/notifications/notification-center'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle
} from '@/components/ui/drawer'

type MenuContextValue = {
  open: boolean
  setOpen: (open: boolean) => void
  slot: HTMLElement | null
  setSlot: (el: HTMLElement | null) => void
  /** Fecha o drawer e roda `action` quando a animação de saída terminar. */
  closeThen: (action?: () => void) => void
}

/**
 * Duração da animação de saída do vaul (TRANSITIONS.DURATION = 0.5 s). O
 * `onAnimationEnd` dele só dispara quando é o próprio vaul que muda o estado,
 * não com `open` controlado de fora, por isso o temporizador.
 */
const CLOSE_MS = 500

const MenuContext = createContext<MenuContextValue | null>(null)

/**
 * Estado do menu `⋯` do cabeçalho no mobile. Fica acima das telas para que
 * elas registrem itens (HeaderMenuItem) sem conhecer o drawer.
 */
export function HeaderMenuProvider({ children }: { children: ReactNode }) {
  const [open, setOpenState] = useState(false)
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // Reabrir antes da ação pendente rodar cancela a ação (evita dialog por
  // cima do drawer reaberto).
  const setOpen = useCallback((next: boolean) => {
    if (next) clearTimeout(timer.current)
    setOpenState(next)
  }, [])
  const closeThen = useCallback((action?: () => void) => {
    clearTimeout(timer.current)
    setOpenState(false)
    if (action) timer.current = setTimeout(action, CLOSE_MS)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <MenuContext.Provider value={{ open, setOpen, slot, setSlot, closeThen }}>
      {children}
    </MenuContext.Provider>
  )
}

function useMenu() {
  const ctx = useContext(MenuContext)
  if (!ctx) throw new Error('HeaderMenuProvider ausente')
  return ctx
}

export function useHeaderMenu() {
  const { closeThen } = useMenu()
  return { close: () => closeThen() }
}

const rowClass = 'min-h-11 w-full justify-start gap-3 px-3 text-sm font-normal'

/** Desenho do switch; o controle de verdade é a linha (role="switch"). */
function SwitchLook({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex h-[18.4px] w-8 shrink-0 items-center rounded-full transition-colors',
        checked ? 'bg-primary' : 'bg-input'
      )}
    >
      <span
        className={cn(
          'bg-background block size-4 rounded-full transition-transform',
          checked ? 'translate-x-[calc(100%-2px)]' : 'translate-x-0'
        )}
      />
    </span>
  )
}

/**
 * Linha do menu `⋯`. Só existe com o drawer aberto (portal para o slot);
 * fechado, não renderiza nada. Por padrão fecha o drawer e só então roda
 * `onSelect`, para dialogs abertos pela ação não brigarem por foco com ele.
 */
export function HeaderMenuItem({
  icon: Icon,
  label,
  onSelect,
  closeOnSelect = true,
  checked,
  trailing
}: {
  icon: LucideIcon
  label: string
  onSelect?: () => void
  closeOnSelect?: boolean
  /** Define: a linha vira um switch (role="switch") com o desenho à direita. */
  checked?: boolean
  trailing?: ReactNode
}) {
  const { slot, closeThen } = useMenu()
  if (!slot) return null
  return createPortal(
    <Button
      type="button"
      variant="ghost"
      className={rowClass}
      role={checked === undefined ? undefined : 'switch'}
      aria-checked={checked}
      onClick={() => (closeOnSelect ? closeThen(onSelect) : onSelect?.())}
    >
      <Icon className="text-muted-foreground" />
      <span className="flex-1 text-left">{label}</span>
      {checked !== undefined && <SwitchLook checked={checked} />}
      {trailing}
    </Button>,
    slot
  )
}

/** Botão `⋯` (só no mobile) e o drawer com central, itens das telas e dúvidas. */
export function HeaderMenu({
  area,
  helpTopic
}: {
  area: PageArea
  helpTopic?: BusinessRulesTopic
}) {
  const t = useTranslations('HeaderMenu')
  const tCommon = useTranslations('Common')
  const { open, setOpen, slot, setSlot, closeThen } = useMenu()
  const center = useNotificationCenter(area)
  const [view, setView] = useState<'menu' | 'notifications'>('menu')
  const [helpOpen, setHelpOpen] = useState(false)
  const unread = center.unread.length

  // Volta ao menu principal depois que o drawer terminou de fechar.
  useEffect(() => {
    if (open) return
    const id = setTimeout(() => setView('menu'), CLOSE_MS)
    return () => clearTimeout(id)
  }, [open])

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground relative size-10 md:hidden"
        aria-label={t('open')}
        data-tour="notifications"
        onClick={() => setOpen(true)}
      >
        <MoreHorizontal />
        {unread > 0 && (
          <span
            data-unread-dot
            aria-hidden
            className="bg-primary ring-background absolute top-2 right-2 size-2 rounded-full ring-2"
          />
        )}
      </Button>
      <Drawer
        autoFocus
        open={open}
        onOpenChange={(next) => {
          if (next) setOpen(true)
          else closeThen()
        }}
      >
        <DrawerContent
          // Os itens das telas entram por portal e, na árvore do React, são
          // filhos da tela: sem isto o Radix os trata como "fora" e fecha o
          // drawer ao tocar neles ou ao focá-los pelo teclado.
          onPointerDownOutside={(e) => {
            if (slot?.contains(e.target as Node)) e.preventDefault()
          }}
          onFocusOutside={(e) => {
            if (slot?.contains(e.target as Node)) e.preventDefault()
          }}
        >
          <DrawerHeader className="sr-only">
            <DrawerTitle>{t('title')}</DrawerTitle>
            <DrawerDescription>{t('title')}</DrawerDescription>
          </DrawerHeader>
          {view === 'notifications' ? (
            <div className="flex min-h-0 flex-col gap-2 overflow-y-auto p-3 pb-6">
              <Button
                type="button"
                variant="ghost"
                className={rowClass}
                aria-label={tCommon('back')}
                onClick={() => setView('menu')}
              >
                <ArrowLeft />
                {t('notifications')}
              </Button>
              <NotificationsPanel area={area} onNavigate={() => closeThen()} />
            </div>
          ) : (
            <div className="flex flex-col gap-1 p-3 pb-6">
              <Button
                type="button"
                variant="ghost"
                className={rowClass}
                onClick={() => setView('notifications')}
              >
                <Bell className="text-muted-foreground" />
                <span className="flex-1 text-left">{t('notifications')}</span>
                {unread > 0 && (
                  <span className="bg-primary text-primary-foreground rounded-full px-1.5 text-[10px] leading-4 font-semibold tabular-nums">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
                <ChevronRight className="text-muted-foreground" />
              </Button>
              <div ref={setSlot} className="flex flex-col gap-1 empty:hidden" />
              {helpTopic && (
                <Button
                  type="button"
                  variant="ghost"
                  className={rowClass}
                  onClick={() => closeThen(() => setHelpOpen(true))}
                >
                  <CircleQuestionMark className="text-muted-foreground" />
                  <span className="flex-1 text-left">{t('help')}</span>
                </Button>
              )}
            </div>
          )}
        </DrawerContent>
      </Drawer>
      {helpTopic && (
        <BusinessRulesDialog
          topic={helpTopic}
          open={helpOpen}
          onOpenChange={setHelpOpen}
        />
      )}
    </>
  )
}
