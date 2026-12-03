import { toast } from 'sonner'
import { getNetworkMessages } from '@/lib/network-messages'

const TOAST_ID = 'server-waking'
const SHOW_AFTER_MS = 5000

let pending = 0
let visible = false

/**
 * Chame ao iniciar uma requisição; devolve a função que encerra o aviso.
 * Se a requisição demorar mais de ~5 s (backend acordando), mostra um toast.
 */
export function startSlowServerNotice(): () => void {
  if (typeof window === 'undefined') return () => undefined

  pending += 1
  const timer = setTimeout(() => {
    if (pending > 0 && !visible) {
      visible = true
      toast.loading(getNetworkMessages().serverWaking, {
        id: TOAST_ID,
        duration: Infinity
      })
    }
  }, SHOW_AFTER_MS)

  let done = false
  return () => {
    if (done) return
    done = true
    clearTimeout(timer)
    pending = Math.max(0, pending - 1)
    if (pending === 0 && visible) {
      visible = false
      toast.dismiss(TOAST_ID)
    }
  }
}
