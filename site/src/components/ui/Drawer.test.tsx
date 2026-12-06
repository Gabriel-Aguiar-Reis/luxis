// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderIntl } from '../test-utils'
import { Drawer } from './Drawer'

afterEach(cleanup)

function Harness({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      <Drawer
        open={open}
        title="Meu painel"
        onClose={() => {
          onClose?.()
          setOpen(false)
        }}
      >
        <p>Conteúdo</p>
      </Drawer>
    </>
  )
}

const dialog = () => document.querySelector('dialog') as HTMLDialogElement

describe('Drawer', () => {
  it('abre e fecha pelo botão, com título e nome acessível', () => {
    renderIntl(<Harness />)
    expect(dialog().open).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    expect(dialog().open).toBe(true)
    expect(dialog().getAttribute('aria-labelledby')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Meu painel' })).toBeTruthy()
    expect(document.body.style.overflow).toBe('hidden')
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(dialog().open).toBe(false)
    expect(document.body.style.overflow).toBe('')
  })

  it('Esc (cancel) fecha pelo estado do pai', () => {
    const onClose = vi.fn()
    renderIntl(<Harness onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    const cancel = new Event('cancel', { cancelable: true })
    act(() => {
      dialog().dispatchEvent(cancel)
    })
    expect(cancel.defaultPrevented).toBe(true)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(dialog().open).toBe(false)
  })

  it('clique no fundo fecha; clique no conteúdo não', () => {
    renderIntl(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    fireEvent.click(screen.getByText('Conteúdo'))
    expect(dialog().open).toBe(true)
    fireEvent.click(dialog())
    expect(dialog().open).toBe(false)
  })

  it('devolve o foco ao botão que abriu', () => {
    renderIntl(<Harness />)
    const trigger = screen.getByRole('button', { name: 'Abrir' })
    trigger.focus()
    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(document.activeElement).toBe(trigger)
  })

  it('o botão de fechar tem alvo de 44 px', () => {
    renderIntl(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    expect(screen.getByRole('button', { name: 'Fechar' }).className).toMatch(
      /size-11/
    )
  })
})
