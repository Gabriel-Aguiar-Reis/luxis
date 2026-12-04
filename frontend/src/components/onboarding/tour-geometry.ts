/**
 * Geometria do tour: recorte do spotlight e posição do cartão em relação ao
 * alvo. Tudo puro (sem DOM) para ser testado sem navegador.
 */

export type Rect = { top: number; left: number; width: number; height: number }
export type Size = { width: number; height: number }
export type Placement = 'top' | 'bottom' | 'left' | 'right'

export type PopoverPosition = {
  placement: Placement
  top: number
  left: number
  /** Posição da seta no eixo cruzado, medida a partir do canto do cartão. */
  arrowOffset: number
}

/** Abaixo disso o cartão vira bottom sheet (mesmo corte da sidebar). */
export const MOBILE_BREAKPOINT = 768

const DEFAULT_ORDER: Placement[] = ['right', 'bottom', 'top', 'left']

/** Retângulo do recorte: o alvo com folga, sem passar das bordas da tela. */
export function spotlightRect(target: Rect, viewport: Size, padding = 6): Rect {
  const top = Math.max(target.top - padding, 2)
  const left = Math.max(target.left - padding, 2)
  const bottom = Math.min(
    target.top + target.height + padding,
    viewport.height - 2
  )
  const right = Math.min(
    target.left + target.width + padding,
    viewport.width - 2
  )
  return {
    top,
    left,
    width: Math.max(right - left, 0),
    height: Math.max(bottom - top, 0)
  }
}

/** Menor retângulo que contém os dois. */
export function unionRect(a: Rect, b: Rect): Rect {
  const top = Math.min(a.top, b.top)
  const left = Math.min(a.left, b.left)
  const bottom = Math.max(a.top + a.height, b.top + b.height)
  const right = Math.max(a.left + a.width, b.left + b.width)
  return { top, left, width: right - left, height: bottom - top }
}

/** Recorte "fechado" no centro da tela: escurece tudo (passos centrados). */
export function centeredRect(viewport: Size): Rect {
  return {
    top: viewport.height / 2,
    left: viewport.width / 2,
    width: 0,
    height: 0
  }
}

/** O alvo tem tamanho e aparece (ao menos em parte) dentro da tela. */
export function isRectVisible(rect: Rect, viewport: Size) {
  if (rect.width <= 0 || rect.height <= 0) return false
  return (
    rect.left + rect.width > 0 &&
    rect.top + rect.height > 0 &&
    rect.left < viewport.width &&
    rect.top < viewport.height
  )
}

function clamp(value: number, min: number, max: number) {
  if (max < min) return min
  return Math.min(Math.max(value, min), max)
}

/** Espaço livre em cada lado do alvo. */
function availableSpace(
  target: Rect,
  viewport: Size
): Record<Placement, number> {
  return {
    top: target.top,
    bottom: viewport.height - (target.top + target.height),
    left: target.left,
    right: viewport.width - (target.left + target.width)
  }
}

/**
 * Escolhe o lado com espaço para o cartão (na ordem de preferência) e centra
 * o cartão no alvo pelo outro eixo, sem sair da tela. Se nenhum lado couber,
 * usa o lado com mais espaço e prende o cartão dentro da tela.
 */
export function computePopoverPosition({
  target,
  popover,
  viewport,
  preferred,
  gap = 14,
  margin = 12,
  arrowPadding = 18
}: {
  target: Rect
  popover: Size
  viewport: Size
  preferred?: Placement
  gap?: number
  margin?: number
  arrowPadding?: number
}): PopoverPosition {
  const space = availableSpace(target, viewport)
  const need: Record<Placement, number> = {
    top: popover.height + gap + margin,
    bottom: popover.height + gap + margin,
    left: popover.width + gap + margin,
    right: popover.width + gap + margin
  }
  const order = preferred
    ? [preferred, ...DEFAULT_ORDER.filter((p) => p !== preferred)]
    : DEFAULT_ORDER
  const placement =
    order.find((p) => space[p] >= need[p]) ??
    order.reduce((best, p) =>
      space[p] - need[p] > space[best] - need[best] ? p : best
    )

  const centerX = target.left + target.width / 2
  const centerY = target.top + target.height / 2
  const maxLeft = viewport.width - popover.width - margin
  const maxTop = viewport.height - popover.height - margin

  let top: number
  let left: number
  if (placement === 'top' || placement === 'bottom') {
    left = clamp(centerX - popover.width / 2, margin, maxLeft)
    top =
      placement === 'bottom'
        ? target.top + target.height + gap
        : target.top - gap - popover.height
    top = clamp(top, margin, maxTop)
  } else {
    top = clamp(centerY - popover.height / 2, margin, maxTop)
    left =
      placement === 'right'
        ? target.left + target.width + gap
        : target.left - gap - popover.width
    left = clamp(left, margin, maxLeft)
  }

  const arrowOffset =
    placement === 'top' || placement === 'bottom'
      ? clamp(centerX - left, arrowPadding, popover.width - arrowPadding)
      : clamp(centerY - top, arrowPadding, popover.height - arrowPadding)

  return { placement, top, left, arrowOffset }
}

/**
 * Quanto rolar para o alvo ficar acima do bottom sheet (no celular) ou
 * dentro da tela: positivo rola para baixo, negativo para cima, 0 já está bom.
 */
export function scrollDeltaToReveal(
  target: Rect,
  viewport: Size,
  {
    topInset = 64,
    bottomInset = 0
  }: { topInset?: number; bottomInset?: number } = {}
) {
  const visibleBottom = viewport.height - bottomInset - 16
  const targetBottom = target.top + target.height
  if (target.top < topInset) return target.top - topInset
  if (targetBottom > visibleBottom) {
    // Sem passar do topo: se o alvo é maior que a área livre, alinha pelo topo.
    return Math.min(targetBottom - visibleBottom, target.top - topInset)
  }
  return 0
}
