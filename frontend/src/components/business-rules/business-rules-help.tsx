'use client'

import { ChevronRight, CircleQuestionMark } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Link } from '@/lib/i18n/navigation'
import { isAdminAreaRole } from '@/lib/permissions'
import { useAuthStore } from '@/stores/use-auth-store'

export type BusinessRulesTopic =
  | 'products'
  | 'models'
  | 'batches'
  | 'returns'
  | 'transfers'
  | 'sales'
  | 'shipments'
  | 'users'
  | 'customers'
  | 'suppliers'

type Rule = {
  label: string
  description: string
}

type TopicContent = {
  title: string
  description: string
  anchor: string
  flow: string[]
  rules: Rule[]
}

function BusinessRulesContent({ topic }: { topic: BusinessRulesTopic }) {
  const t = useTranslations('BusinessRules')
  const role = useAuthStore((state) => state.user?.role)
  const content = t.raw(`topics.${topic}`) as TopicContent
  const helpHref = (
    isAdminAreaRole(role) ? '/home/help' : '/my-space/help'
  ) as '/home/help'
  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>{content.title}</DialogTitle>
        <DialogDescription>{content.description}</DialogDescription>
      </DialogHeader>
      <div className="space-y-6">
        <div>
          <h3 className="mb-3 text-sm font-semibold">{t('flowTitle')}</h3>
          <ol className="flex flex-wrap items-center gap-2">
            {content.flow.map((step, index) => (
              <li key={step} className="flex items-center gap-2">
                <span className="bg-muted rounded-md border px-3 py-2 text-xs font-medium">
                  {step}
                </span>
                {index < content.flow.length - 1 && (
                  <span className="text-muted-foreground" aria-hidden="true">
                    →
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-3">
          {content.rules.map((rule) => (
            <div key={rule.label} className="border-primary border-l-2 pl-3">
              <h3 className="text-sm font-semibold">{rule.label}</h3>
              <p className="text-muted-foreground text-sm">
                {rule.description}
              </p>
            </div>
          ))}
        </div>
        <Button asChild variant="secondary" className="min-h-11 w-full">
          <Link href={`${helpHref}#${content.anchor}` as '/home/help'}>
            {t('fullHelp')}
            <ChevronRight className="ml-1 size-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </DialogContent>
  )
}

/** As regras do assunto num diálogo controlado de fora (sem botão próprio). */
export function BusinessRulesDialog({
  topic,
  open,
  onOpenChange
}: {
  topic: BusinessRulesTopic
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <BusinessRulesContent topic={topic} />
    </Dialog>
  )
}

/**
 * Botão "Como funciona?" que abre as regras do assunto da tela. O conteúdo vem
 * de BusinessRules.topics.* (pt/en) e o link leva à seção certa da Ajuda.
 */
export function BusinessRulesHelp({
  topic,
  variant = 'button',
  className
}: {
  topic: BusinessRulesTopic
  variant?: 'button' | 'icon'
  className?: string
}) {
  const t = useTranslations('BusinessRules')
  const content = t.raw(`topics.${topic}`) as TopicContent
  const label = t('buttonLabel', { topic: content.title })

  return (
    <Dialog>
      <DialogTrigger asChild>
        {variant === 'icon' ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={cn('text-muted-foreground shrink-0', className)}
            aria-label={label}
            title={label}
          >
            <CircleQuestionMark aria-hidden="true" />
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 shrink-0 gap-2 px-3"
            aria-label={label}
            title={label}
          >
            <CircleQuestionMark className="size-5" aria-hidden="true" />
            {t('button')}
          </Button>
        )}
      </DialogTrigger>
      <BusinessRulesContent topic={topic} />
    </Dialog>
  )
}
