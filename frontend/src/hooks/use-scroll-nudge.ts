'use client'

import { type RefObject, useEffect } from 'react'

const DISTANCE = 56
const STEP_MS = 520

/**
 * Dica de rolagem horizontal: quando a lista tem mais itens do que cabem, ela
 * "dá uma balançada" para a esquerda e volta, uma vez por `key` e por sessão.
 * Só em tela de toque, sem movimento reduzido e se a pessoa ainda não rolou.
 * O `scroll-snap` obrigatório devolveria a rolagem curta ao ponto inicial na
 * hora (a dica ficaria invisível); por isso ele é desligado só durante a dica.
 */
export function useScrollNudge(
  ref: RefObject<HTMLElement | null>,
  key: string,
  deps: ReadonlyArray<unknown> = []
) {
  useEffect(() => {
    const el = ref.current
    if (!el || typeof window === 'undefined') return
    if (!window.matchMedia?.('(pointer: coarse)').matches) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const storageKey = `nudge:${key}`
    try {
      if (sessionStorage.getItem(storageKey)) return
    } catch {
      // sessionStorage indisponível: segue sem lembrar
    }
    const overflow = el.scrollWidth - el.clientWidth
    if (overflow <= 8 || el.scrollLeft > 0) return

    let cancelled = false
    const timers: ReturnType<typeof setTimeout>[] = []
    const snapType = el.style.scrollSnapType
    const restoreSnap = () => {
      el.style.scrollSnapType = snapType
    }
    const cancel = () => {
      cancelled = true
      for (const timer of timers) clearTimeout(timer)
      restoreSnap()
    }
    el.addEventListener('touchstart', cancel, { once: true, passive: true })

    timers.push(
      setTimeout(() => {
        if (cancelled) return
        el.style.scrollSnapType = 'none'
        el.scrollTo({ left: Math.min(DISTANCE, overflow), behavior: 'smooth' })
        timers.push(
          setTimeout(() => {
            if (cancelled) return
            el.scrollTo({ left: 0, behavior: 'smooth' })
            try {
              sessionStorage.setItem(storageKey, '1')
            } catch {
              // ignora
            }
            // Devolve o snap quando a volta termina.
            timers.push(setTimeout(restoreSnap, STEP_MS))
          }, STEP_MS)
        )
      }, 700)
    )
    return () => {
      cancel()
      el.removeEventListener('touchstart', cancel)
    }
  }, [ref, key, ...deps])
}
