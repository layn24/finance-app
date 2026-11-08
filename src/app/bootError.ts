import { applyUpdate, hasUpdate, subscribeUpdates } from './updates'

/**
 * Plain-DOM screen for when the app bundle fails to load (no React, no innerHTML: only
 * textContent). Offers to retry and, as soon as a new version is detected, to update.
 */
export function renderBootError(root: HTMLElement): void {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') => {
    const node = document.createElement(tag)
    node.className = className
    node.textContent = text
    return node
  }
  const box = el('div', 'mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-6')
  box.setAttribute('role', 'alert')
  box.append(
    el('h1', 'text-xl font-semibold', 'No se pudo cargar la app'),
    el(
      'p',
      'text-sm text-muted-foreground',
      'Revisa tu conexión e inténtalo de nuevo. Si acaba de salir una versión nueva, se instalará al actualizar.',
    ),
  )
  const button = el(
    'button',
    'min-h-11 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground',
    'Reintentar',
  )
  button.type = 'button'
  const sync = () => {
    button.textContent = hasUpdate() ? 'Actualizar a la nueva versión' : 'Reintentar'
  }
  button.addEventListener('click', () => (hasUpdate() ? applyUpdate() : location.reload()))
  subscribeUpdates(sync)
  sync()
  box.append(button)
  root.replaceChildren(box)
}
