import { createBrowserRouter, type RouteObject } from 'react-router'

import { AppLayout } from './AppLayout'
import { ErrorPage } from './pages/ErrorPage'
import { HomePage } from './pages/HomePage'
import { MorePage } from './pages/MorePage'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { SettingsPage } from './pages/SettingsPage'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'resumen', element: <PlaceholderPage title="Resumen" phase={8} /> },
      { path: 'movimientos', element: <PlaceholderPage title="Movimientos" phase={4} /> },
      { path: 'nuevo', element: <PlaceholderPage title="Nuevo movimiento" phase={4} /> },
      { path: 'presupuesto', element: <PlaceholderPage title="Presupuesto" phase={5} /> },
      { path: 'ahorros', element: <PlaceholderPage title="Ahorros" phase={6} /> },
      { path: 'prestamos', element: <PlaceholderPage title="Préstamos" phase={7} /> },
      { path: 'mas', element: <MorePage /> },
      { path: 'ajustes', element: <SettingsPage /> },
    ],
  },
]

export const createRouter = () => createBrowserRouter(routes)
