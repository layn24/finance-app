import type { ComponentType } from 'react'

import { usePrivacy } from '@/lib/privacy'

/**
 * Renders a screen and re-renders it (without remounting: typed form data stays) when amounts
 * are hidden or revealed. Route elements are stable objects, so React would otherwise skip
 * the screens and leave amounts as they were until the next navigation.
 */
export function PrivacyAware({ page: Page }: { page: ComponentType }) {
  usePrivacy()
  return <Page />
}
