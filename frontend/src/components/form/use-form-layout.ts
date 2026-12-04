'use client'

import { createContext, useContext, useSyncExternalStore } from 'react'

/** Mesmo corte do Tailwind `md` (768px): abaixo disso é "mobile". */
const MOBILE_QUERY = '(max-width: 767.98px)'

function subscribe(onChange: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const mql = window.matchMedia(MOBILE_QUERY)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}

function getSnapshot() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia(MOBILE_QUERY).matches
}

/**
 * `true` abaixo de 768px. Sincronizado com `matchMedia` (sem esperar um
 * efeito), então o primeiro render no cliente já sai no modo certo.
 */
export function useIsFormMobile() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}

export type FormLayout = {
  /** `sections`: tudo de uma vez (desktop). `wizard`: um passo por vez. */
  mode: 'sections' | 'wizard'
  /** Quantas colunas um `FormRow` pode usar. */
  columns: 1 | 2
}

export const FormLayoutContext = createContext<FormLayout>({
  mode: 'sections',
  columns: 2
})

export function useFormLayout() {
  return useContext(FormLayoutContext)
}
