'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { PromotionDraftDto, PromotionDto } from '@/api/model'
import { useCreateIntent } from '@/components/layout/command-menu'
import { HeaderActions } from '@/components/layout/page-shell'
import { PromotionFormDialog } from '@/components/promotions/promotion-form-dialog'
import { PromotionsTable } from '@/components/promotions/promotions-table'
import { Button } from '@/components/ui/button'
import { usePromotionActions } from '@/hooks/use-promotions'
import {
  type PromotionFormValues,
  toCreateDto,
  toUpdateDto
} from '@/lib/promotions'
import { useAuthStore } from '@/stores/use-auth-store'

type FormState = {
  /** Muda a cada abertura: o formulário remonta com os valores novos. */
  key: number
  promotion?: PromotionDto
  draft?: PromotionDraftDto
}

/** Promoções (só ADMIN): lista com painel de detalhe e formulário em painel lateral. */
export function AdminPromotionsPage() {
  const t = useTranslations('Promotions')
  const isAdmin = useAuthStore((state) => state.user?.role === 'ADMIN')
  const actions = usePromotionActions()
  const [form, setForm] = useState<FormState | null>(null)
  const [opened, setOpened] = useState(0)

  const open = (next: Omit<FormState, 'key'> = {}) => {
    setOpened((n) => n + 1)
    setForm({ key: opened + 1, ...next })
  }
  useCreateIntent(isAdmin ? () => open() : undefined)

  if (!isAdmin) {
    return <p className="text-muted-foreground p-4 text-sm">{t('adminOnly')}</p>
  }

  const save = async (values: PromotionFormValues) => {
    if (form?.promotion) {
      await actions.update(
        form.promotion.id,
        toUpdateDto(values, form.promotion)
      )
    } else {
      await actions.create(toCreateDto(values))
    }
  }

  return (
    <>
      <HeaderActions>
        <Button
          size="sm"
          className="min-h-11 md:min-h-8"
          onClick={() => open()}
        >
          <Plus />
          <span className="hidden sm:inline">{t('new')}</span>
          <span className="sr-only sm:hidden">{t('new')}</span>
        </Button>
      </HeaderActions>

      <PromotionsTable
        onEdit={(promotion) => open({ promotion })}
        onEnd={actions.end}
        onDuplicate={async (id) => open({ draft: await actions.duplicate(id) })}
      />

      {form && (
        <PromotionFormDialog
          key={form.key}
          open
          onClose={() => setForm(null)}
          promotion={form.promotion}
          draft={form.draft}
          onSubmit={save}
        />
      )}
    </>
  )
}
