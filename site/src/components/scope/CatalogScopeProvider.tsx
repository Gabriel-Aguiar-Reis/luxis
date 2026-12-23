'use client'

import { usePathname } from 'next/navigation'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react'
import {
  CATALOG_SCOPE_KEY,
  codeFromPath,
  isCatalogCode,
  scopedHref
} from '@/lib/catalog-scope'

type CatalogScope = {
  code: string | null
  // false enquanto a sessão não foi lida (fora de /r/, antes de montar).
  ready: boolean
  href: (to: string) => string
}

const CatalogScopeContext = createContext<CatalogScope>({
  code: null,
  ready: true,
  href: (to) => to
})

function readSession(): string | null {
  try {
    const value = window.sessionStorage.getItem(CATALOG_SCOPE_KEY)
    return isCatalogCode(value) ? value : null
  } catch {
    // Armazenamento bloqueado: fora de /r/ o site é o geral.
    return null
  }
}

function writeSession(code: string) {
  try {
    window.sessionStorage.setItem(CATALOG_SCOPE_KEY, code)
  } catch {
    // Armazenamento bloqueado: o escopo vale só enquanto estiver em /r/.
  }
}

export function CatalogScopeProvider({ children }: { children: ReactNode }) {
  // Dentro de /r/ o caminho manda, também no servidor.
  const fromPath = codeFromPath(usePathname() ?? '')
  const [stored, setStored] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    if (fromPath) writeSession(fromPath)
    setStored(fromPath ?? readSession())
    setMounted(true)
  }, [fromPath])

  const code = fromPath ?? stored
  const ready = fromPath !== null || mounted
  // Esconde o que é só do site geral (globals.css). Antes de saber o escopo,
  // não desfaz o que o script do <head> marcou.
  useEffect(() => {
    if (!ready) return
    document.documentElement.toggleAttribute(
      'data-catalog-scope',
      code !== null
    )
  }, [code, ready])

  const href = useCallback((to: string) => scopedHref(code, to), [code])
  const value = useMemo(() => ({ code, ready, href }), [code, ready, href])

  return (
    <CatalogScopeContext.Provider value={value}>
      {children}
    </CatalogScopeContext.Provider>
  )
}

export const useCatalogScope = () => useContext(CatalogScopeContext)
