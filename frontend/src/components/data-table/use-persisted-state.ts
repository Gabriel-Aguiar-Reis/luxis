'use client'

import { useCallback, useEffect, useState } from 'react'

/**
 * useState sincronizado com localStorage. Só lê no cliente; os componentes
 * que o usam renderizam após os dados chegarem (sem SSR de tabela).
 */
export function usePersistedState<T>(key: string | undefined, initial: T) {
  const [value, setValue] = useState<T>(() => {
    if (!key || typeof window === 'undefined') return initial
    try {
      const stored = window.localStorage.getItem(key)
      return stored ? { ...initial, ...JSON.parse(stored) } : initial
    } catch {
      return initial
    }
  })

  useEffect(() => {
    if (!key) return
    try {
      window.localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Armazenamento indisponível (modo privado, cota): segue só em memória.
    }
  }, [key, value])

  const reset = useCallback(() => setValue(initial), [initial])

  return [value, setValue, reset] as const
}
