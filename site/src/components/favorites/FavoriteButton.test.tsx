// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SessionProvider } from '../account/SessionProvider'
import { renderIntl } from '../test-utils'
import { FavoriteButton } from './FavoriteButton'
import { FavoritesLink } from './FavoritesLink'
import { FavoritesProvider } from './FavoritesProvider'

vi.mock('next/navigation', () => ({ usePathname: () => '/' }))
vi.mock('@/lib/account-api', () => ({
  API_BASE: '/api/backend/public/v1',
  checkSession: vi.fn().mockResolvedValue(false),
  setAnonymousFavorite: vi.fn().mockResolvedValue({ ok: true })
}))

beforeEach(() => window.localStorage.clear())
afterEach(cleanup)

const wrap = (ui: React.ReactNode) =>
  renderIntl(
    <SessionProvider>
      <FavoritesProvider>{ui}</FavoritesProvider>
    </SessionProvider>
  )

describe('FavoriteButton', () => {
  it('rótulo, aria-pressed e alvo de 44 px; alterna ao clicar', async () => {
    wrap(<FavoriteButton slug="anel" name="Anel Teste" />)
    const button = await screen.findByRole('button', {
      name: 'Favoritar Anel Teste'
    })
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(button.className).toMatch(/min-h-11/)
    expect(button.className).toMatch(/min-w-11/)
    fireEvent.click(button)
    const pressed = await screen.findByRole('button', {
      name: 'Remover Anel Teste dos favoritos'
    })
    expect(pressed.getAttribute('aria-pressed')).toBe('true')
    expect(pressed.querySelector('svg')?.getAttribute('class')).toMatch(
      /fill-primary/
    )
  })

  it('não fica dentro de um <a>', () => {
    const { container } = wrap(<FavoriteButton slug="a" name="A" />)
    expect(container.querySelector('a button')).toBeNull()
  })
})

describe('FavoritesLink', () => {
  it('leva a /favoritos, com contador que some quando 0', async () => {
    wrap(
      <>
        <FavoriteButton slug="a" name="A" />
        <FavoritesLink />
      </>
    )
    const link = screen.getByRole('link', { name: 'Favoritos' })
    expect(link.getAttribute('href')).toBe('/favoritos')
    expect(link.textContent).not.toMatch(/\d/)
    fireEvent.click(await screen.findByRole('button', { name: 'Favoritar A' }))
    await waitFor(() =>
      expect(
        screen.getByRole('link', { name: 'Favoritos, 1 peça' }).textContent
      ).toContain('1')
    )
  })
})
