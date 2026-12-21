import { useEffect, useRef, useState } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'

import { OfflineBanner } from '@/features/offline/OfflineBanner'
import { generateDueRecurring } from '@/features/recurring/api'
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

/**
 * After navigating (not on first load), focus goes to the new screen's title so screen readers
 * announce it and keyboard users continue from the top; the scroll position is untouched here
 * (ScrollRestoration puts new screens at the top and restores it on "back").
 */
function useFocusTitleOnNavigate(pathname: string) {
  const main = useRef<HTMLElement>(null)
  const shown = useRef(pathname)
  useEffect(() => {
    if (shown.current === pathname) return // first load (and StrictMode's second run)
    shown.current = pathname
    const title = main.current?.querySelector<HTMLElement>('h1')
    if (!title) return
    title.tabIndex = -1
    title.focus({ preventScroll: true })
  }, [pathname])
  return main
}

/**
 * Recurring movements due since the nightly job (or created while the app was closed) appear
 * as soon as the app opens. Once per mount; the database job remains the source of truth.
 */
function useGenerateDueRecurring() {
  const ran = useRef(false)
  useEffect(() => {
    if (ran.current || !navigator.onLine) return
    ran.current = true
    generateDueRecurring().catch(() => {}) // offline or locked: the nightly job covers it
  }, [])
}

export function AppLayout() {
  const { pathname } = useLocation()
  useGenerateDueRecurring()
  const dir = useRouteDirection(pathname)
  const main = useFocusTitleOnNavigate(pathname)
  return (
    <div className="flex min-h-dvh">
      <SideNav />
      {/* overflow-x-clip: a screen sliding in never adds a horizontal scrollbar. */}
      <main
        ref={main}
        className="w-full min-w-0 flex-1 overflow-x-clip px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28 md:px-6 lg:px-8 lg:pb-10"
      >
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
      {/* New screens start at the top; "back" returns to where you were. */}
      <ScrollRestoration />
    </div>
  )
}
