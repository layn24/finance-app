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
import { RecurringFormPage } from '@/features/recurring/RecurringFormPage'
import { RecurringPage } from '@/features/recurring/RecurringPage'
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
import { PrivacyAware } from './PrivacyAware'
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
              { index: true, element: <PrivacyAware page={HomePage} /> },
              {
                path: 'resumen',
                // Lazy: keeps Recharts out of the main bundle.
                lazy: async () => ({
                  element: (
                    <PrivacyAware
                      page={(await import('@/features/summary/SummaryPage')).SummaryPage}
                    />
                  ),
                }),
              },
              { path: 'movimientos', element: <PrivacyAware page={TransactionsPage} /> },
              { path: 'movimientos/:id', element: <PrivacyAware page={TransactionFormPage} /> },
              { path: 'nuevo', element: <PrivacyAware page={TransactionFormPage} /> },
              { path: 'ajustes/cuentas', element: <PrivacyAware page={AccountsPage} /> },
              { path: 'ajustes/cuentas/nueva', element: <PrivacyAware page={AccountFormPage} /> },
              { path: 'ajustes/cuentas/:id', element: <PrivacyAware page={AccountFormPage} /> },
              { path: 'ajustes/categorias', element: <PrivacyAware page={CategoriesPage} /> },
              {
                path: 'ajustes/categorias/nueva',
                element: <PrivacyAware page={CategoryFormPage} />,
              },
              { path: 'ajustes/categorias/:id', element: <PrivacyAware page={CategoryFormPage} /> },
              { path: 'ajustes/reglas', element: <PrivacyAware page={RulesPage} /> },
              { path: 'ajustes/reglas/nueva', element: <PrivacyAware page={RuleFormPage} /> },
              { path: 'ajustes/reglas/:id', element: <PrivacyAware page={RuleFormPage} /> },
              { path: 'ajustes/gmail', element: <PrivacyAware page={GmailPage} /> },
              { path: 'ajustes/recurrentes', element: <PrivacyAware page={RecurringPage} /> },
              {
                path: 'ajustes/recurrentes/nuevo',
                element: <PrivacyAware page={RecurringFormPage} />,
              },
              {
                path: 'ajustes/recurrentes/:id',
                element: <PrivacyAware page={RecurringFormPage} />,
              },
              { path: 'revisar', element: <PrivacyAware page={ReviewPage} /> },
              { path: 'presupuesto', element: <PrivacyAware page={BudgetPage} /> },
              { path: 'presupuesto/nuevo', element: <PrivacyAware page={BudgetFormPage} /> },
              { path: 'presupuesto/:id', element: <PrivacyAware page={BudgetFormPage} /> },
              { path: 'ahorros', element: <PrivacyAware page={SavingsPage} /> },
              { path: 'ahorros/nueva', element: <PrivacyAware page={GoalFormPage} /> },
              { path: 'ahorros/:id', element: <PrivacyAware page={GoalDetailPage} /> },
              { path: 'ahorros/:id/editar', element: <PrivacyAware page={GoalFormPage} /> },
              { path: 'prestamos', element: <PrivacyAware page={LoansPage} /> },
              { path: 'prestamos/nuevo', element: <PrivacyAware page={LoanFormPage} /> },
              { path: 'prestamos/:id', element: <PrivacyAware page={LoanDetailPage} /> },
              { path: 'prestamos/:id/editar', element: <PrivacyAware page={LoanFormPage} /> },
              { path: 'mas', element: <PrivacyAware page={MorePage} /> },
              { path: 'ajustes', element: <PrivacyAware page={SettingsPage} /> },
            ],
          },
        ],
      },
    ],
  },
]

export const createRouter = () => createBrowserRouter(routes)
