'use client'

import {
  type CSSProperties,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { useRouter } from '@/lib/i18n/navigation'
import { useOnboarding } from './onboarding-provider'
import { TourCard, type TourCardText } from './tour-card'
import {
  centeredRect,
  computePopoverPosition,
  type Placement,
  type Size,
  spotlightRect
} from './tour-geometry'
import {
  availableTourSteps,
  clampStep,
  getTourSteps,
  roleMessageKey,
  type TourRole,
  type TourStep,
  tourKeyAction
} from './tour-steps'
import { useTourTarget } from './use-tour-target'

const FLOATING_WIDTH = 352
const DEFAULT_CARD: Size = { width: FLOATING_WIDTH, height: 220 }

function useViewport(): Size {
  const [size, setSize] = useState<Size>({ width: 1024, height: 768 })
  useLayoutEffect(() => {
    const update = () =>
      setSize({ width: window.innerWidth, height: window.innerHeight })
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return size
}

function focusables(root: HTMLElement) {
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
    )
  )
}

/**
 * O menu do celular é um Dialog do Radix: ele trava foco, fecha com clique
 * fora e marca o resto da página com aria-hidden. Com o tour por cima, os
 * eventos do tour não podem chegar até ele, e o tour precisa continuar
 * visível para o leitor de tela.
 */
function useIsolateFromModalLayers(node: HTMLElement | null) {
  useEffect(() => {
    if (!node) return
    const stop = (event: Event) => event.stopPropagation()
    const events = [
      'pointerdown',
      'mousedown',
      'touchstart',
      'focusin',
      'focusout'
    ]
    for (const name of events) node.addEventListener(name, stop)
    const unhide = () => {
      if (node.getAttribute('aria-hidden')) node.removeAttribute('aria-hidden')
      if (node.hasAttribute('inert')) node.removeAttribute('inert')
    }
    const observer = new MutationObserver(unhide)
    observer.observe(node, {
      attributes: true,
      attributeFilter: ['aria-hidden', 'inert']
    })
    return () => {
      for (const name of events) node.removeEventListener(name, stop)
      observer.disconnect()
    }
  }, [node])
}

const ARROW_SIDE: Record<Placement, string> = {
  bottom: '-top-[7px] border-t border-l',
  top: '-bottom-[7px] border-r border-b',
  right: '-left-[7px] border-b border-l',
  left: '-right-[7px] border-t border-r'
}

/**
 * Tour de primeiro acesso, por perfil: o fundo escurece com um recorte em
 * volta do elemento real da tela, e um cartão ancorado (bottom sheet no
 * celular) explica uma ideia por passo. Só "Pular", Esc e "Concluir" marcam
 * como concluído.
 */
export function OnboardingModal() {
  const { isHydrated, role, isOnboardingComplete } = useOnboarding()
  const steps = getTourSteps(role)
  if (!role || !isHydrated || isOnboardingComplete || steps.length === 0) {
    return null
  }
  return <Tour role={role} allSteps={steps} />
}

function existsInDom(selectors: string[]) {
  return selectors.some((selector) => document.querySelector(selector))
}

/**
 * Passos opcionais saem do tour se o alvo não existe. A lista é revista
 * enquanto a boas-vindas está aberta (o cabeçalho pode montar depois) e fica
 * fixa a partir do primeiro "Próximo", para o progresso não mudar no meio.
 */
function useAvailableSteps(allSteps: TourStep[], frozen: boolean) {
  const [steps, setSteps] = useState(() =>
    availableTourSteps(allSteps, existsInDom)
  )
  useEffect(() => {
    if (frozen) return
    const check = () => {
      const next = availableTourSteps(allSteps, existsInDom)
      setSteps((prev) =>
        prev.length === next.length && prev.every((s, i) => s === next[i])
          ? prev
          : next
      )
    }
    check()
    const timer = window.setInterval(check, 500)
    return () => window.clearInterval(timer)
  }, [allSteps, frozen])
  return steps
}

function Tour({ role, allSteps }: { role: TourRole; allSteps: TourStep[] }) {
  const { currentStep, setCurrentStep, completeOnboarding, skipOnboarding } =
    useOnboarding()
  const steps = useAvailableSteps(allSteps, currentStep > 0)
  const t = useTranslations('Onboarding')
  const router = useRouter()
  const titleId = useId()
  const descriptionId = useId()

  const index = clampStep(currentStep, steps.length)
  const step = steps[index]
  const isLast = index === steps.length - 1

  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const primaryRef = useRef<HTMLButtonElement>(null)
  const [cardSize, setCardSize] = useState<Size>(DEFAULT_CARD)
  const viewport = useViewport()
  const isNarrow = viewport.width < 768

  const { rect, status, isMobile } = useTourTarget(
    step,
    true,
    isNarrow ? cardSize.height : 0
  )
  const asSheet = isMobile || isNarrow
  // Alvo na metade de baixo (ex.: "Ajuda" no rodapé do menu): o cartão sobe
  // para o topo em vez de cobrir o que está sendo destacado.
  const dockTop =
    asSheet &&
    !!rect &&
    rect.top + rect.height / 2 > viewport.height / 2 &&
    rect.top > cardSize.height + 16
  useIsolateFromModalLayers(root)

  // Mede o cartão para posicionar (e para saber quanto o sheet cobre).
  useLayoutEffect(() => {
    const el = cardRef.current
    if (!el) return
    const measure = () => {
      const { width, height } = el.getBoundingClientRect()
      setCardSize((prev) =>
        Math.abs(prev.width - width) < 1 && Math.abs(prev.height - height) < 1
          ? prev
          : { width, height }
      )
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const goNext = useCallback(() => {
    if (isLast) completeOnboarding()
    else setCurrentStep(index + 1)
  }, [isLast, completeOnboarding, setCurrentStep, index])

  const goPrevious = useCallback(() => {
    if (index > 0) setCurrentStep(index - 1)
  }, [index, setCurrentStep])

  const handleCta = useCallback(() => {
    completeOnboarding()
    if (step.href) router.push(step.href as never)
  }, [completeOnboarding, router, step.href])

  // Foco no botão principal a cada passo; devolve o foco ao sair.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    return () => previous?.focus?.({ preventScroll: true })
  }, [])

  // Refoca a cada passo e quando o alvo é achado (o menu do celular abre).
  useEffect(() => {
    const focus = () => {
      const active = document.activeElement as HTMLElement | null
      if (active && root && !root.contains(active)) active.blur?.()
      primaryRef.current?.focus({ preventScroll: true })
    }
    focus()
    // O menu do celular puxa o foco ao abrir: retoma depois da animação.
    const timer = window.setTimeout(focus, 400)
    return () => window.clearTimeout(timer)
  }, [step.id, status, root])

  // Teclado: Esc pula, setas navegam, Tab fica preso no cartão.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab' && cardRef.current) {
        const items = focusables(cardRef.current)
        if (items.length === 0) return
        event.preventDefault()
        const current = items.indexOf(document.activeElement as HTMLElement)
        const delta = event.shiftKey ? -1 : 1
        const next =
          current === -1
            ? event.shiftKey
              ? items.length - 1
              : 0
            : (current + delta + items.length) % items.length
        items[next].focus()
        return
      }
      const action = tourKeyAction(event.key)
      if (!action) return
      if (action === 'skip') {
        event.preventDefault()
        skipOnboarding()
      } else if (action === 'next' && !isLast) {
        event.preventDefault()
        goNext()
      } else if (action === 'previous') {
        event.preventDefault()
        goPrevious()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [goNext, goPrevious, skipOnboarding, isLast])

  const key = roleMessageKey[role]
  const text: TourCardText = {
    title: t(`${key}.steps.${step.id}.title`),
    description: t(`${key}.steps.${step.id}.description`),
    cta: t.has(`${key}.steps.${step.id}.cta`)
      ? t(`${key}.steps.${step.id}.cta`)
      : undefined
  }
  const progress = t('progress', { current: index + 1, total: steps.length })

  const anchored = step.kind === 'spot' && status === 'found' && rect !== null
  const searching = step.kind === 'spot' && status === 'searching'
  const hole = anchored ? spotlightRect(rect, viewport) : centeredRect(viewport)

  let cardStyle: CSSProperties
  let arrow: { placement: Placement; offset: number } | null = null
  if (asSheet) {
    cardStyle = {}
  } else if (anchored) {
    const pos = computePopoverPosition({
      target: hole,
      popover: cardSize,
      viewport,
      preferred: step.placement
    })
    cardStyle = { top: pos.top, left: pos.left, width: FLOATING_WIDTH }
    arrow = { placement: pos.placement, offset: pos.arrowOffset }
  } else {
    const width = step.kind === 'spot' ? FLOATING_WIDTH : 420
    cardStyle = {
      top: Math.max((viewport.height - cardSize.height) / 2, 12),
      left: Math.max((viewport.width - width) / 2, 12),
      width
    }
  }

  return createPortal(
    <div
      ref={setRoot}
      className="pointer-events-auto fixed inset-0 z-[100]"
      style={{ pointerEvents: 'auto' }}
      data-tour-root=""
    >
      {/* Bloqueia a tela atrás do tour (o clique não faz nada). */}
      <div className="absolute inset-0" aria-hidden="true" />

      {/* Fundo escuro com recorte no alvo. */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none fixed rounded-xl [--tour-dim:oklch(0.17_0.03_320/0.68)] dark:[--tour-dim:oklch(0_0_0/0.74)]',
          'transition-[top,left,width,height,box-shadow] duration-300 ease-out motion-reduce:transition-none'
        )}
        style={{
          top: hole.top,
          left: hole.left,
          width: hole.width,
          height: hole.height,
          // Contorno na cor da marca + halo suave + o escurecimento do resto.
          boxShadow: anchored
            ? '0 0 0 2px var(--primary), 0 0 0 7px color-mix(in oklch, var(--primary) 28%, transparent), 0 0 0 200vmax var(--tour-dim)'
            : '0 0 0 0 transparent, 0 0 0 0 transparent, 0 0 0 200vmax var(--tour-dim)'
        }}
      />

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className={cn(
          'bg-popover text-popover-foreground fixed border shadow-2xl outline-none',
          asSheet
            ? cn(
                'inset-x-0 max-h-[85dvh] overflow-y-auto transition-[top,bottom] duration-200',
                dockTop
                  ? 'top-0 rounded-b-3xl pt-[env(safe-area-inset-top)]'
                  : 'bottom-0 rounded-t-3xl pb-[env(safe-area-inset-bottom)]'
              )
            : 'rounded-2xl transition-[top,left,opacity] duration-300 ease-out motion-reduce:transition-none',
          searching && !asSheet ? 'opacity-0' : 'opacity-100'
        )}
        style={cardStyle}
      >
        {asSheet && !dockTop && (
          <div className="flex justify-center pt-2.5" aria-hidden="true">
            <span className="bg-muted-foreground/30 h-1 w-10 rounded-full" />
          </div>
        )}
        {arrow && (
          <span
            aria-hidden="true"
            className={cn(
              'bg-popover absolute size-3.5 rotate-45',
              ARROW_SIDE[arrow.placement]
            )}
            style={
              arrow.placement === 'top' || arrow.placement === 'bottom'
                ? { left: arrow.offset - 7 }
                : { top: arrow.offset - 7 }
            }
          />
        )}
        <TourCard
          step={step}
          text={text}
          index={index}
          total={steps.length}
          variant={asSheet ? 'sheet' : 'floating'}
          titleId={titleId}
          descriptionId={descriptionId}
          primaryRef={primaryRef}
          labels={{
            next: t('next'),
            previous: t('previous'),
            skip: t('skip'),
            start: t('start'),
            later: t('later'),
            finish: t('getStarted'),
            progress,
            roleLabel: t(`${key}.label`),
            helpHint: t('helpHint')
          }}
          onNext={goNext}
          onPrevious={goPrevious}
          onSkip={skipOnboarding}
          onCta={handleCta}
        />
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {`${progress}. ${text.title}. ${text.description}`}
        </p>
      </div>
    </div>,
    document.body
  )
}
