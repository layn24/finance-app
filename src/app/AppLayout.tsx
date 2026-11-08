import { useState } from 'react'
import { Outlet, useLocation } from 'react-router'

import { OfflineBanner } from '@/features/offline/OfflineBanner'
import { BottomNav } from './BottomNav'
import { ReloadPrompt } from './ReloadPrompt'
import { routeDirection, type RouteDirection } from './routeDirection'
import { SideNav } from './SideNav'

/** Remembers the previous path to know where the next screen comes from (index.css). */
function useRouteDirection(pathname: string): RouteDirection {
  const [prev, setPrev] = useState(pathname)
  const [dir, setDir] = useState<RouteDirection>('none')
  if (pathname !== prev) {
    setPrev(pathname)
    setDir(routeDirection(prev, pathname))
  }
  return dir
}

export function AppLayout() {
  const { pathname } = useLocation()
  const dir = useRouteDirection(pathname)
  return (
    <div className="flex min-h-dvh">
      <SideNav />
      {/* overflow-x-clip: a screen sliding in never adds a horizontal scrollbar. */}
      <main className="w-full min-w-0 flex-1 overflow-x-clip px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28 md:px-6 lg:px-8 lg:pb-10">
        <div className="mx-auto w-full max-w-screen-xl">
          <OfflineBanner />
          {/* Keyed by route so each screen plays its entrance, from the side it belongs to. */}
          <div key={pathname} className="route-enter" data-dir={dir}>
            <Outlet />
          </div>
        </div>
      </main>
      <BottomNav />
      <ReloadPrompt />
    </div>
  )
}
