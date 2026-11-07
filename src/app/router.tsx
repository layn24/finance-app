import { createBrowserRouter, type RouteObject } from 'react-router'

import { AuthStep, RequireAal2 } from '@/features/auth/guards'
import { LoginPage } from '@/features/auth/LoginPage'
import { MfaEnrollPage } from '@/features/auth/MfaEnrollPage'
import { MfaVerifyPage } from '@/features/auth/MfaVerifyPage'
import { AppLayout } from './AppLayout'
import { AppProviders } from './AppProviders'
import { ErrorPage } from './pages/ErrorPage'
import { HomePage } from './pages/HomePage'
import { MorePage } from './pages/MorePage'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { SettingsPage } from './pages/SettingsPage'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppProviders />,
    errorElement: <ErrorPage />,
    children: [
      {
        path: 'login',
        element: (
          <AuthStep step="signedOut">
            <LoginPage />
          </AuthStep>
        ),
      },
      {
        path: 'mfa/enrolar',
        element: (
          <AuthStep step="needsEnroll">
            <MfaEnrollPage />
          </AuthStep>
        ),
      },
      {
        path: 'mfa/verificar',
        element: (
          <AuthStep step="needsVerify">
            <MfaVerifyPage />
          </AuthStep>
        ),
      },
      {
        element: <RequireAal2 />,
        children: [
          {
            element: <AppLayout />,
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
        ],
      },
    ],
  },
]

export const createRouter = () => createBrowserRouter(routes)
