'use client'

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import {
  addMyFavorite,
  listMyFavorites,
  mergeMyFavorites,
  removeMyFavorite,
  setAnonymousFavorite
} from '@/lib/account-api'
import {
  ensureVisitorId,
  FAVORITES_KEY,
  FAVORITES_MAX,
  readLocalFavorites,
  readVisitorId,
  removeSlug,
  toggleSlug,
  writeLocalFavorites
} from '@/lib/favorites'
import { useSession } from '../account/SessionProvider'

type FavoritesContextValue = {
  slugs: string[]
  isFavorite: (slug: string) => boolean
  toggle: (slug: string) => void
  remove: (slug: string) => void
  count: number
  source: 'local' | 'server'
  // false até a sessão e a lista serem resolvidas no navegador.
  ready: boolean
}

const noop = () => undefined
const FavoritesContext = createContext<FavoritesContextValue>({
  slugs: [],
  isFavorite: () => false,
  toggle: noop,
  remove: noop,
  count: 0,
  source: 'local',
  ready: false
})

// Duas fontes, uma interface: anônima usa o localStorage (e avisa o servidor em
// segundo plano para o contador); logada usa o perfil, com marcação otimista.
export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { status } = useSession()
  const [local, setLocal] = useState<string[]>([])
  const [localReady, setLocalReady] = useState(false)
  // null = lista do servidor ainda não carregada
  const [server, setServer] = useState<string[] | null>(null)
  const serverRef = useRef<string[] | null>(null)
  const previousStatus = useRef(status)
  // Conta sem perfil: o servidor responde 409 PROFILE_REQUIRED; a cópia local segue valendo.
  const [noProfile, setNoProfile] = useState(false)
  const [retry, setRetry] = useState(0)

  const applyServer = useCallback((next: string[] | null) => {
    serverRef.current = next
    setServer(next)
  }, [])

  useEffect(() => {
    setLocal(readLocalFavorites())
    setLocalReady(true)
    // Outras abas: o evento só dispara fora da aba que gravou.
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === FAVORITES_KEY) {
        setLocal(readLocalFavorites())
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Entrou: junta a lista local (e o contador anônimo do aparelho) ao perfil.
  // Saiu: esvazia a cópia local (aparelho compartilhado).
  useEffect(() => {
    const before = previousStatus.current
    previousStatus.current = status
    if (status === 'anonymous' && before === 'authenticated') {
      applyServer(null)
      setNoProfile(false)
      writeLocalFavorites([])
      setLocal([])
      return
    }
    if (status !== 'authenticated') return
    let alive = true
    ;(async () => {
      const localSlugs = readLocalFavorites()
      const visitorId = readVisitorId() ?? undefined
      const merged = await mergeMyFavorites({
        slugs: localSlugs,
        visitorId
      }).catch(() => null)
      if (!alive) return
      if (merged?.status === 409 && merged.error === 'PROFILE_REQUIRED') {
        // Não esvazia a lista local nem troca a fonte: tenta de novo ao voltar à aba.
        setNoProfile(true)
        return
      }
      if (merged?.ok && merged.data) {
        setNoProfile(false)
        applyServer(merged.data.slugs)
        writeLocalFavorites([])
        setLocal([])
        return
      }
      const listed = await listMyFavorites().catch(() => null)
      if (!alive) return
      applyServer(listed?.ok && listed.data ? listed.data.slugs : [])
    })()
    return () => {
      alive = false
    }
  }, [status, applyServer, retry])

  // Sem perfil: quando o cadastro for concluído (em outra aba ou depois), volta a tentar o servidor.
  useEffect(() => {
    if (!noProfile) return
    const again = () => setRetry((n) => n + 1)
    window.addEventListener('focus', again)
    return () => window.removeEventListener('focus', again)
  }, [noProfile])

  const loggedIn = status === 'authenticated' && server !== null
  const slugs = loggedIn ? server : local

  const change = useCallback(
    (slug: string, wantOn: boolean | 'toggle') => {
      if (serverRef.current !== null && status === 'authenticated') {
        const before = serverRef.current
        const on = wantOn === 'toggle' ? !before.includes(slug) : wantOn
        if (on === before.includes(slug)) return
        applyServer(
          on
            ? [slug, ...before].slice(0, FAVORITES_MAX)
            : removeSlug(before, slug)
        )
        const call = on ? addMyFavorite(slug) : removeMyFavorite(slug)
        call
          .then((res) => {
            if (!res.ok) throw new Error('favorito recusado')
          })
          .catch(() => {
            // Desfaz só esta peça, sem pisar em outras mudanças feitas no meio.
            const current = serverRef.current ?? before
            applyServer(
              on
                ? removeSlug(current, slug)
                : [slug, ...removeSlug(current, slug)].slice(0, FAVORITES_MAX)
            )
          })
        return
      }
      // Parte do que está salvo (outra aba pode ter mudado).
      const saved = readLocalFavorites()
      const on = wantOn === 'toggle' ? !saved.includes(slug) : wantOn
      if (on === saved.includes(slug)) return
      const next = on ? toggleSlug(saved, slug) : removeSlug(saved, slug)
      writeLocalFavorites(next)
      setLocal(next)
      const visitorId = on ? ensureVisitorId() : readVisitorId()
      if (visitorId) {
        // Contador anônimo: nunca atrapalha o coração.
        try {
          Promise.resolve(setAnonymousFavorite(slug, visitorId, on)).catch(noop)
        } catch {
          // ignorado de propósito
        }
      }
    },
    [status, applyServer]
  )

  const value = useMemo<FavoritesContextValue>(
    () => ({
      slugs,
      isFavorite: (slug) => slugs.includes(slug),
      toggle: (slug) => change(slug, 'toggle'),
      remove: (slug) => change(slug, false),
      count: slugs.length,
      source: loggedIn ? 'server' : 'local',
      ready:
        localReady &&
        status !== 'unknown' &&
        (status !== 'authenticated' || server !== null || noProfile)
    }),
    [slugs, change, loggedIn, localReady, status, server, noProfile]
  )

  return (
    <FavoritesContext.Provider value={value}>
      {children}
    </FavoritesContext.Provider>
  )
}

export const useFavorites = () => useContext(FavoritesContext)
