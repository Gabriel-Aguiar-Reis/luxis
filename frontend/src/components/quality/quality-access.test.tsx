import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import pt from '@/messages/pt.json'

const { role, hooks } = vi.hoisted(() => ({
  role: { value: 'RESELLER' as string },
  hooks: {
    useQualityOccurrences: vi.fn(),
    useSupplierDispatches: vi.fn(),
    useSupplierQuality: vi.fn(),
    useSupplierDispatch: vi.fn()
  }
}))

vi.mock('@/stores/use-auth-store', () => ({
  useAuthStore: (selector?: (state: unknown) => unknown) => {
    const state = { user: { role: role.value } }
    return selector ? selector(state) : state
  }
}))
vi.mock('@/hooks/use-quality', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  ...hooks
}))
vi.mock('@/components/layout/command-menu', () => ({
  useRegisterCommandRecords: () => undefined,
  OPEN_RECORD_EVENT: 'luxis:open-record'
}))
vi.mock('@/components/layout/page-shell', () => ({
  HeaderActions: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  )
}))

import { QualityPage } from '@/components/quality/quality-page'

describe('QualityPage: acesso', () => {
  beforeEach(() => {
    for (const hook of Object.values(hooks)) hook.mockReset()
  })

  it('revendedora não vê a tela nem chama as APIs', () => {
    role.value = 'RESELLER'
    render(
      <NextIntlClientProvider locale="pt" messages={pt}>
        <QualityPage />
      </NextIntlClientProvider>
    )
    expect(screen.getByText(/não tem acesso/i)).toBeTruthy()
    for (const hook of Object.values(hooks)) {
      expect(hook).not.toHaveBeenCalled()
    }
  })
})
