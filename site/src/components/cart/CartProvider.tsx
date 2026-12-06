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
  addItem,
  CART_STORAGE_KEY,
  type CartItem,
  cartCount,
  parseCart,
  removeItem,
  removeSlugs,
  setQuantity
} from '@/lib/cart'

type CartContextValue = {
  items: CartItem[]
  // false até o `localStorage` ser lido no navegador (servidor e primeira
  // pintura saem vazios, sem erro de hidratação).
  ready: boolean
  add: (slug: string, quantity?: number) => void
  setQty: (slug: string, quantity: number) => void
  remove: (slug: string) => void
  removeMany: (slugs: string[]) => void
  clear: () => void
  count: number
}

const noop = () => undefined
const CartContext = createContext<CartContextValue>({
  items: [],
  ready: false,
  add: noop,
  setQty: noop,
  remove: noop,
  removeMany: noop,
  clear: noop,
  count: 0
})

function readStorage(): CartItem[] {
  try {
    return parseCart(window.localStorage.getItem(CART_STORAGE_KEY))
  } catch {
    // Modo privado ou armazenamento bloqueado: carrinho vazio.
    return []
  }
}

function writeStorage(items: CartItem[]) {
  try {
    if (items.length === 0) window.localStorage.removeItem(CART_STORAGE_KEY)
    else window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items))
  } catch {
    // Cota cheia ou bloqueado: o carrinho segue só em memória nesta aba.
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])
  const [ready, setReady] = useState(false)
  const latest = useRef<CartItem[]>([])

  useEffect(() => {
    const apply = (next: CartItem[]) => {
      latest.current = next
      setItems(next)
    }
    apply(readStorage())
    setReady(true)
    // Outras abas: o evento só dispara fora da aba que gravou.
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === CART_STORAGE_KEY) {
        apply(readStorage())
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const update = useCallback((change: (cart: CartItem[]) => CartItem[]) => {
    // Parte do que está salvo (outra aba pode ter mudado) para não sobrescrever.
    const next = change(readStorage())
    latest.current = next
    setItems(next)
    writeStorage(next)
  }, [])

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      ready,
      add: (slug, quantity) => update((c) => addItem(c, slug, quantity)),
      setQty: (slug, quantity) => update((c) => setQuantity(c, slug, quantity)),
      remove: (slug) => update((c) => removeItem(c, slug)),
      removeMany: (slugs) => update((c) => removeSlugs(c, slugs)),
      clear: () => update(() => []),
      count: cartCount(items)
    }),
    [items, ready, update]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export const useCart = () => useContext(CartContext)
