import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'

import { isTypingTarget } from '@/hooks/useTypingFocus'
import { BottomNav } from './BottomNav'

function renderWithFields() {
  render(
    <MemoryRouter>
      <label>
        Monto
        <input inputMode="decimal" />
      </label>
      <label>
        <input type="checkbox" /> Vincular
      </label>
      <BottomNav />
    </MemoryRouter>,
  )
}

describe('BottomNav while typing', () => {
  it('hides while a text field has focus so it never covers it with the keyboard', async () => {
    renderWithFields()
    const nav = () => screen.queryByRole('navigation', { name: 'Navegación principal' })
    expect(nav()).toBeInTheDocument()

    await userEvent.click(screen.getByLabelText('Monto'))
    expect(nav()).not.toBeInTheDocument() // hidden → not in the accessibility tree

    await userEvent.click(screen.getByLabelText('Vincular')) // checkboxes don't open a keyboard
    await vi.waitFor(() => expect(nav()).toBeInTheDocument())
  })

  it('only treats keyboard-opening elements as typing targets', () => {
    const input = (type: string) => Object.assign(document.createElement('input'), { type })
    expect(isTypingTarget(input('text'))).toBe(true)
    expect(isTypingTarget(input('date'))).toBe(true)
    expect(isTypingTarget(input('checkbox'))).toBe(false)
    expect(isTypingTarget(input('submit'))).toBe(false)
    expect(isTypingTarget(document.createElement('textarea'))).toBe(true)
    expect(isTypingTarget(document.createElement('button'))).toBe(false)
    expect(isTypingTarget(null)).toBe(false)
  })
})
