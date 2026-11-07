import { useEffect, useState } from 'react'

const NON_TEXT_INPUTS = new Set([
  'checkbox',
  'radio',
  'button',
  'submit',
  'reset',
  'range',
  'color',
  'file',
])

/** True while an element that opens the on-screen keyboard has focus. */
export function isTypingTarget(el: Element | null): boolean {
  if (!el) return false
  if (el instanceof HTMLTextAreaElement) return !el.readOnly
  if (el instanceof HTMLInputElement) return !el.readOnly && !NON_TEXT_INPUTS.has(el.type)
  return el instanceof HTMLElement && el.isContentEditable === true
}

/**
 * Tracks whether the user is typing (keyboard likely open on mobile). Used to hide the fixed
 * bottom nav so it never covers the field being edited.
 */
export function useTypingFocus(): boolean {
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    const update = () => setTyping(isTypingTarget(document.activeElement))
    document.addEventListener('focusin', update)
    // focusout fires before focus moves; check after it lands.
    const onOut = () => setTimeout(update, 0)
    document.addEventListener('focusout', onOut)
    return () => {
      document.removeEventListener('focusin', update)
      document.removeEventListener('focusout', onOut)
    }
  }, [])
  return typing
}
