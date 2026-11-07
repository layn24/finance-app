import { createBrowserRouter, type RouteObject } from 'react-router'

import { AccountFormPage } from '@/features/accounts/AccountFormPage'
import { AccountsPage } from '@/features/accounts/AccountsPage'
import { AuthStep, RequireAal2 } from '@/features/auth/guards'
import { BudgetFormPage } from '@/features/budgets/BudgetFormPage'
import { BudgetPage } from '@/features/budgets/BudgetPage'
import { CategoriesPage } from '@/features/categories/CategoriesPage'
import { CategoryFormPage } from '@/features/categories/CategoryFormPage'
import { LoanDetailPage } from '@/features/loans/LoanDetailPage'
import { LoanFormPage } from '@/features/loans/LoanFormPage'
import { LoansPage } from '@/features/loans/LoansPage'
import { GoalDetailPage } from '@/features/savings/GoalDetailPage'
import { GoalFormPage } from '@/features/savings/GoalFormPage'
import { SavingsPage } from '@/features/savings/SavingsPage'
import { ReviewPage } from '@/features/review/ReviewPage'
import { RuleFormPage } from '@/features/rules/RuleFormPage'
import { RulesPage } from '@/features/rules/RulesPage'
import { GmailPage } from '@/features/settings/GmailPage'
import { TransactionFormPage } from '@/features/transactions/TransactionFormPage'
import { TransactionsPage } from '@/features/transactions/TransactionsPage'
import { LoginPage } from '@/features/auth/LoginPage'
import { MfaEnrollPage } from '@/features/auth/MfaEnrollPage'
import { MfaVerifyPage } from '@/features/auth/MfaVerifyPage'
import { FullScreenLoader } from '@/components/FullScreenLoader'
import { AppLayout } from './AppLayout'
import { AppProviders } from './AppProviders'
import { ErrorPage } from './pages/ErrorPage'
import { HomePage } from './pages/HomePage'
import { MorePage } from './pages/MorePage'
import { SettingsPage } from './pages/SettingsPage'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppProviders />,
    errorElement: <ErrorPage />,
    // Shown while a lazy route (e.g. Resumen) loads on a direct visit.
    hydrateFallbackElement: <FullScreenLoader />,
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
              {
                path: 'resumen',
                // Lazy: keeps Recharts out of the main bundle.
                lazy: async () => ({
                  Component: (await import('@/features/summary/SummaryPage')).SummaryPage,
                }),
              },
              { path: 'movimientos', element: <TransactionsPage /> },
              { path: 'movimientos/:id', element: <TransactionFormPage /> },
              { path: 'nuevo', element: <TransactionFormPage /> },
              { path: 'ajustes/cuentas', element: <AccountsPage /> },
              { path: 'ajustes/cuentas/nueva', element: <AccountFormPage /> },
              { path: 'ajustes/cuentas/:id', element: <AccountFormPage /> },
              { path: 'ajustes/categorias', element: <CategoriesPage /> },
              { path: 'ajustes/categorias/nueva', element: <CategoryFormPage /> },
              { path: 'ajustes/categorias/:id', element: <CategoryFormPage /> },
              { path: 'ajustes/reglas', element: <RulesPage /> },
              { path: 'ajustes/reglas/nueva', element: <RuleFormPage /> },
              { path: 'ajustes/reglas/:id', element: <RuleFormPage /> },
              { path: 'ajustes/gmail', element: <GmailPage /> },
              { path: 'revisar', element: <ReviewPage /> },
              { path: 'presupuesto', element: <BudgetPage /> },
              { path: 'presupuesto/nuevo', element: <BudgetFormPage /> },
              { path: 'presupuesto/:id', element: <BudgetFormPage /> },
              { path: 'ahorros', element: <SavingsPage /> },
              { path: 'ahorros/nueva', element: <GoalFormPage /> },
              { path: 'ahorros/:id', element: <GoalDetailPage /> },
              { path: 'ahorros/:id/editar', element: <GoalFormPage /> },
              { path: 'prestamos', element: <LoansPage /> },
              { path: 'prestamos/nuevo', element: <LoanFormPage /> },
              { path: 'prestamos/:id', element: <LoanDetailPage /> },
              { path: 'prestamos/:id/editar', element: <LoanFormPage /> },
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
