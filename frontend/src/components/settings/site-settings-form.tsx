'use client'

import { useEffect, useMemo } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { AtSign, MessageCircle, Store } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { FormField, FormInput } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  useSiteSettings,
  useUpdateSiteSettings
} from '@/hooks/use-site-settings'
import { useAuthStore } from '@/stores/use-auth-store'

/** Mesmas regras do backend (UpdateSiteSettingsDto). */
export const INSTAGRAM_URL_PATTERN =
  /^https:\/\/(www\.)?instagram\.com(\/[^\s]*)?$/

export type SiteSettingsMessages = {
  adminWhatsapp: string
  instagramUrl: string
  businessName: string
}

export function buildSiteSettingsSchema(messages: SiteSettingsMessages) {
  return z.object({
    adminWhatsapp: z
      .string()
      .trim()
      .regex(/^\d{12,13}$/, messages.adminWhatsapp),
    instagramUrl: z
      .string()
      .trim()
      .regex(INSTAGRAM_URL_PATTERN, messages.instagramUrl),
    businessName: z
      .string()
      .trim()
      .min(2, messages.businessName)
      .max(80, messages.businessName)
  })
}

export type SiteSettingsFormValues = z.infer<
  ReturnType<typeof buildSiteSettingsSchema>
>

const EMPTY: SiteSettingsFormValues = {
  adminWhatsapp: '',
  instagramUrl: '',
  businessName: ''
}

/** Só dígitos: o WhatsApp é guardado sem máscara nem "+". */
const onlyDigits = (value: string) => value.replace(/\D/g, '').slice(0, 13)

type SiteSettingsFormViewProps = {
  initial: SiteSettingsFormValues
  messages: SiteSettingsMessages
  labels: {
    adminWhatsapp: string
    adminWhatsappHint: string
    adminWhatsappPlaceholder: string
    instagramUrl: string
    instagramUrlHint: string
    businessName: string
    businessNameHint: string
    save: string
    saving: string
  }
  isSaving?: boolean
  onSubmit: (values: SiteSettingsFormValues) => void | Promise<void>
}

/** Formulário puro (sem rede), reutilizado pela página e pelo teste. */
export function SiteSettingsFormView({
  initial,
  messages,
  labels,
  isSaving = false,
  onSubmit
}: SiteSettingsFormViewProps) {
  const schema = useMemo(() => buildSiteSettingsSchema(messages), [messages])
  const form = useForm<SiteSettingsFormValues>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: initial
  })

  // Quando os dados do servidor chegam (ou são salvos), o formulário os reflete.
  useEffect(() => {
    form.reset(initial)
  }, [initial, form])

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
      >
        <FormField
          control={form.control}
          name="adminWhatsapp"
          label={labels.adminWhatsapp}
          hint={labels.adminWhatsappHint}
          required
          render={({ field }) => (
            <FormInput
              {...field}
              icon={MessageCircle}
              prefix="+"
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              placeholder={labels.adminWhatsappPlaceholder}
              onChange={(e) => field.onChange(onlyDigits(e.target.value))}
            />
          )}
        />
        <FormField
          control={form.control}
          name="instagramUrl"
          label={labels.instagramUrl}
          hint={labels.instagramUrlHint}
          required
          render={({ field }) => (
            <FormInput
              {...field}
              icon={AtSign}
              type="url"
              inputMode="url"
              autoComplete="off"
              placeholder="https://www.instagram.com/sua_loja/"
            />
          )}
        />
        <FormField
          control={form.control}
          name="businessName"
          label={labels.businessName}
          hint={labels.businessNameHint}
          required
          render={({ field }) => (
            <FormInput
              {...field}
              icon={Store}
              autoComplete="organization"
              maxLength={80}
            />
          )}
        />
        <Button
          type="submit"
          className="w-full max-md:min-h-11 md:w-auto"
          disabled={isSaving}
        >
          {isSaving ? labels.saving : labels.save}
        </Button>
      </form>
    </Form>
  )
}

/** Tela de configurações do site (ADMIN). */
export function SiteSettingsForm() {
  const t = useTranslations('SiteSettings')
  const queryClient = useQueryClient()
  const role = useAuthStore((state) => state.user?.role)
  const isAdmin = role === 'ADMIN'
  const { data, isError } = useSiteSettings(isAdmin)
  const update = useUpdateSiteSettings(queryClient)

  const messages = useMemo<SiteSettingsMessages>(
    () => ({
      adminWhatsapp: t('errors.adminWhatsapp'),
      instagramUrl: t('errors.instagramUrl'),
      businessName: t('errors.businessName')
    }),
    [t]
  )

  const initial = useMemo<SiteSettingsFormValues>(
    () =>
      data
        ? {
            adminWhatsapp: data.adminWhatsapp,
            instagramUrl: data.instagramUrl,
            businessName: data.businessName
          }
        : EMPTY,
    [data]
  )

  if (!isAdmin) {
    return <p className="text-muted-foreground p-4 text-sm">{t('adminOnly')}</p>
  }

  return (
    <div className="mx-auto w-full max-w-xl space-y-4 p-3 md:p-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('title')}</CardTitle>
          <p className="text-muted-foreground text-sm">{t('description')}</p>
        </CardHeader>
        <CardContent>
          {isError ? (
            <p role="alert" className="text-destructive text-sm">
              {t('loadError')}
            </p>
          ) : (
            <SiteSettingsFormView
              initial={initial}
              messages={messages}
              isSaving={update.isPending}
              labels={{
                adminWhatsapp: t('fields.adminWhatsapp'),
                adminWhatsappHint: t('fields.adminWhatsappHint'),
                adminWhatsappPlaceholder: t('fields.adminWhatsappPlaceholder'),
                instagramUrl: t('fields.instagramUrl'),
                instagramUrlHint: t('fields.instagramUrlHint'),
                businessName: t('fields.businessName'),
                businessNameHint: t('fields.businessNameHint'),
                save: t('save'),
                saving: t('saving')
              }}
              onSubmit={async (values) => {
                await update.mutateAsync(values).catch(() => undefined)
              }}
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
