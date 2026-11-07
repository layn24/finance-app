import {
  ArrowLeftRight,
  ChartPie,
  Ellipsis,
  HandCoins,
  Inbox,
  House,
  LayoutDashboard,
  PiggyBank,
  Settings,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

const home: NavItem = { to: '/', label: 'Inicio', icon: House }
const transactions: NavItem = { to: '/movimientos', label: 'Movimientos', icon: ArrowLeftRight }
const budget: NavItem = { to: '/presupuesto', label: 'Presupuesto', icon: ChartPie }
const more: NavItem = { to: '/mas', label: 'Más', icon: Ellipsis }

/** Bottom nav tabs, split around the central (+) button. */
export const bottomNav = { left: [home, transactions], right: [budget, more] } as const

/** Items under "Más" on mobile; listed directly in the side nav on desktop. */
export const secondaryNav: NavItem[] = [
  { to: '/revisar', label: 'Por revisar', icon: Inbox },
  { to: '/ahorros', label: 'Ahorros', icon: PiggyBank },
  { to: '/prestamos', label: 'Préstamos', icon: HandCoins },
  { to: '/ajustes', label: 'Ajustes', icon: Settings },
]

export const sideNav: NavItem[] = [
  home,
  { to: '/resumen', label: 'Resumen', icon: LayoutDashboard },
  transactions,
  budget,
  ...secondaryNav,
]
