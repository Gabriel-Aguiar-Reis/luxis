import { render } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactElement, ReactNode } from 'react'
import messages from '@/messages/pt-BR.json'

function Providers({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider locale="pt-BR" messages={messages}>
      {children}
    </NextIntlClientProvider>
  )
}

// Renderiza com as mensagens reais de pt-BR (os testes leem o mesmo texto da interface).
// `wrapper` faz o `rerender` manter o provider.
// jsdom ainda não implementa <dialog>.showModal()/close(): simula o essencial
// (atributo open, evento close e cancel no Esc, que o navegador dispara sozinho).
if (typeof HTMLDialogElement !== 'undefined') {
  const proto = HTMLDialogElement.prototype
  if (!proto.showModal) {
    proto.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    proto.close = function close(this: HTMLDialogElement) {
      if (!this.hasAttribute('open')) return
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
  }
}

export function renderIntl(ui: ReactElement) {
  return render(ui, { wrapper: Providers })
}
