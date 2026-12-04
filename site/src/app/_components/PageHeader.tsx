import type { ReactNode } from 'react'
import { Container, Section } from '@/components/ui/Container'

// Cabecalho padrao das paginas internas: h1 (unico da pagina) e texto de apoio.
export function PageHeader({
  title,
  lead,
  children
}: {
  title: string
  lead?: string
  children?: ReactNode
}) {
  return (
    <Section tone="soft" className="py-8 sm:py-12 lg:py-16">
      <Container className="flex flex-col gap-3">
        <h1 className="text-4xl font-semibold text-primary sm:text-5xl">
          {title}
        </h1>
        {lead && <p className="max-w-prose text-lg">{lead}</p>}
        {children}
      </Container>
    </Section>
  )
}
