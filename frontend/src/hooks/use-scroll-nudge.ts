'use client'

import { type RefObject, useEffect } from 'react'

const DISTANCE = 36
const STEP_MS = 420

/**
 * Dica de rolagem horizontal: quando a lista tem mais itens do que cabem, ela
 * "dá uma balançada" para a esquerda e volta, uma vez por `key` e por sessão.
 * Só em tela de toque, sem movimento reduzido e se a pessoa ainda não rolou.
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
    const cancel = () => {
      cancelled = true
      for (const timer of timers) clearTimeout(timer)
    }
    el.addEventListener('touchstart', cancel, { once: true, passive: true })

    timers.push(
      setTimeout(() => {
        if (cancelled) return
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
