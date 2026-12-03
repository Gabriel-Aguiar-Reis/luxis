'use client'

import dynamic from 'next/dynamic'

// Em produção o ramo vira `null` no build e o painel não entra no bundle.
// NEXT_PUBLIC_DEV_TOOLS=false esconde o painel também em dev.
const DevTools =
  process.env.NODE_ENV !== 'production' &&
  process.env.NEXT_PUBLIC_DEV_TOOLS !== 'false'
    ? dynamic(() => import('./dev-tools'), { ssr: false })
    : () => null

export function DevToolsMount() {
  return <DevTools />
}
