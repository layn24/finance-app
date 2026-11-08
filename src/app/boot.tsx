import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'

import { createRouter } from './router'

/** Imported dynamically by main.tsx so that a failure here never blocks app updates. */
export function mount(root: HTMLElement): void {
  createRoot(root).render(
    <StrictMode>
      <RouterProvider router={createRouter()} />
    </StrictMode>,
  )
}
