import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  buildSiteSettingsSchema,
  SiteSettingsFormView
} from './site-settings-form'

vi.mock('next-intl', () => ({
  useLocale: () => 'pt',
  useTranslations: () => (key: string) => key
}))

const messages = {
  adminWhatsapp: 'whatsapp-invalido',
  instagramUrl: 'instagram-invalido',
  businessName: 'nome-invalido'
}

const labels = {
  adminWhatsapp: 'WhatsApp',
  adminWhatsappHint: 'dica',
  adminWhatsappPlaceholder: '5511987654321',
  instagramUrl: 'Instagram',
  instagramUrlHint: 'dica',
  businessName: 'Nome',
  businessNameHint: 'dica',
  save: 'Salvar',
  saving: 'Salvando'
}

const initial = {
  adminWhatsapp: '5500000000000',
  instagramUrl: 'https://www.instagram.com/preciosastt_semijoias/',
  businessName: 'Preciosas Semijoias'
}

describe('schema das configurações do site', () => {
  const schema = buildSiteSettingsSchema(messages)
  const parse = (over: Partial<typeof initial>) =>
    schema.safeParse({ ...initial, ...over })

  it('aceita WhatsApp com 12 ou 13 dígitos', () => {
    expect(parse({ adminWhatsapp: '5511987654321' }).success).toBe(true)
    expect(parse({ adminWhatsapp: '551187654321' }).success).toBe(true)
  })

  it.each(['11987654321', '55119876543210', '+5511987654321', 'abc', ''])(
    'rejeita WhatsApp %j',
    (value) => {
      expect(parse({ adminWhatsapp: value }).success).toBe(false)
    }
  )

  it('rejeita Instagram fora do instagram.com ou sem https', () => {
    expect(parse({ instagramUrl: 'http://instagram.com/x' }).success).toBe(
      false
    )
    expect(parse({ instagramUrl: 'https://exemplo.com/x' }).success).toBe(false)
    expect(parse({ instagramUrl: 'https://instagram.com/x' }).success).toBe(
      true
    )
  })

  it('exige nome de 2 a 80 caracteres', () => {
    expect(parse({ businessName: 'A' }).success).toBe(false)
    expect(parse({ businessName: 'x'.repeat(81) }).success).toBe(false)
  })
})

describe('formulário de configurações do site', () => {
  it('bloqueia o envio e mostra o erro quando o WhatsApp é inválido', async () => {
    const onSubmit = vi.fn()
    render(
      <SiteSettingsFormView
        initial={initial}
        messages={messages}
        labels={labels}
        onSubmit={onSubmit}
      />
    )
    fireEvent.change(screen.getByLabelText(/WhatsApp/), {
      target: { value: '11987654321' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('whatsapp-invalido')).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('só aceita dígitos no campo de WhatsApp', () => {
    render(
      <SiteSettingsFormView
        initial={initial}
        messages={messages}
        labels={labels}
        onSubmit={vi.fn()}
      />
    )
    const input = screen.getByLabelText(/WhatsApp/) as HTMLInputElement
    fireEvent.change(input, { target: { value: '+55 (11) 98765-4321' } })
    expect(input.value).toBe('5511987654321')
  })

  it('envia os valores quando tudo é válido', async () => {
    const onSubmit = vi.fn()
    render(
      <SiteSettingsFormView
        initial={initial}
        messages={messages}
        labels={labels}
        onSubmit={onSubmit}
      />
    )
    fireEvent.change(screen.getByLabelText(/WhatsApp/), {
      target: { value: '5511987654321' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toEqual({
      ...initial,
      adminWhatsapp: '5511987654321'
    })
  })
})
