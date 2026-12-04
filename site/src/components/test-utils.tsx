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
export function renderIntl(ui: ReactElement) {
  return render(ui, { wrapper: Providers })
}
