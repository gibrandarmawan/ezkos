import { NavLink, Outlet } from 'react-router-dom'
import {
  Building2,
  ClipboardList,
  Home,
  LogOut,
  Users as UsersIcon,
  Wallet,
  Wrench,
} from 'lucide-react'
import { useAuth } from '../lib/auth'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'

const NAV_ITEMS = [
  { to: '/', label: 'Overview', end: true, icon: Home },
  { to: '/properties', label: 'Properties', icon: Building2 },
  { to: '/leases', label: 'Leases', icon: ClipboardList },
  { to: '/payments', label: 'Payments', icon: Wallet },
  { to: '/maintenance', label: 'Maintenance', icon: Wrench },
  { to: '/users', label: 'Users', icon: UsersIcon },
]

function initials(name: string) {
  return name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export function Layout() {
  const { user, logout } = useAuth()
  const { data: properties } = useFetch(() => api.properties.list())
  const kosan = properties?.[0]
  const brandColor = kosan?.logoColor || 'var(--color-brand)'

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-64 shrink-0 border-r border-[var(--color-border)] bg-[var(--color-surface)] md:flex md:flex-col">
        <div className="flex items-center gap-3 px-5 py-5">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-sm font-bold text-white"
            style={{ backgroundColor: brandColor }}
          >
            {kosan ? initials(kosan.name) : 'EZ'}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[var(--color-text)]">
              {kosan?.name ?? 'EZKos'}
            </p>
            <p className="truncate text-xs text-[var(--color-text-muted)]">
              {kosan ? `${kosan.city}` : 'Propman Dashboard'}
            </p>
          </div>
        </div>
        <nav className="flex flex-col gap-0.5 px-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--color-brand-soft)] text-[var(--color-brand)]'
                      : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            )
          })}
        </nav>
        <div className="mt-auto border-t border-[var(--color-border)] p-3">
          <div className="flex items-center gap-2.5 rounded-[var(--radius-md)] px-2 py-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-hover)] text-xs font-semibold text-[var(--color-text)]">
              {user ? initials(user.name) : ''}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[var(--color-text)]">{user?.name}</p>
              <p className="truncate text-xs text-[var(--color-text-muted)]">{user?.phone}</p>
            </div>
          </div>
          <button
            onClick={() => logout()}
            className="mt-1 flex w-full items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-left text-xs font-medium text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Log out
          </button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-xs font-bold text-white"
              style={{ backgroundColor: brandColor }}
            >
              {kosan ? initials(kosan.name) : 'EZ'}
            </div>
            <p className="text-sm font-semibold text-[var(--color-text)]">{kosan?.name ?? 'EZKos'}</p>
          </div>
          <button
            onClick={() => logout()}
            className="rounded-full p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]"
            aria-label="Log out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </header>
        <nav className="flex gap-1 overflow-x-auto border-b border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5 md:hidden">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-medium ${
                    isActive
                      ? 'bg-[var(--color-brand-soft)] text-[var(--color-brand)]'
                      : 'text-[var(--color-text-muted)]'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </NavLink>
            )
          })}
        </nav>
        <main className="flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
