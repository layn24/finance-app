import { Outlet, useLocation } from 'react-router'

import { OfflineBanner } from '@/features/offline/OfflineBanner'
import { BottomNav } from './BottomNav'
import { ReloadPrompt } from './ReloadPrompt'
import { SideNav } from './SideNav'

export function AppLayout() {
  const { pathname } = useLocation()
  return (
    <div className="flex min-h-dvh">
      <div aria-hidden className="app-backdrop" />
      <SideNav />
      <main className="w-full min-w-0 flex-1 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28 md:px-6 lg:px-8 lg:pb-10">
        <div className="mx-auto w-full max-w-screen-xl">
          <OfflineBanner />
          {/* Keyed by route so every screen plays its entrance animation. */}
          <div key={pathname} className="page-enter">
            <Outlet />
          </div>
        </div>
      </main>
      <BottomNav />
      <ReloadPrompt />
    </div>
  )
}
