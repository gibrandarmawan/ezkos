import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import type { ComponentType, SVGProps } from 'react'
import {
  IconBell,
  IconBuilding,
  IconDashboard,
  IconDoor,
  IconFile,
  IconLogout,
  IconUsers,
  IconWallet,
  IconWrench
} from './icons'
import { useAuth } from '../lib/auth'

interface NavItem {
  to: string
  label: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
}

const navItems: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: IconDashboard },
  { to: '/properties', label: 'Properti', icon: IconBuilding },
  { to: '/units', label: 'Unit', icon: IconDoor },
  { to: '/tenants', label: 'Penyewa', icon: IconUsers },
  { to: '/leases', label: 'Sewa', icon: IconFile },
  { to: '/payments', label: 'Pembayaran', icon: IconWallet },
  { to: '/maintenance', label: 'Kerusakan', icon: IconWrench },
  { to: '/notifications', label: 'Notifikasi', icon: IconBell }
]

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500 text-sm font-bold text-slate-900">
        EZ
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold tracking-tight text-white">EZKos</span>
        <span className="block text-[11px] text-slate-400">Property Manager</span>
      </span>
    </div>
  )
}

function navClass(active: boolean, mobile = false) {
  if (mobile) {
    return `whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition ${
      active ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
    }`
  }
  return `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
    active
      ? 'bg-emerald-500/10 text-emerald-300'
      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
  }`
}

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const roleLabel = user?.role === 'MANAGER' ? 'Pengelola' : 'Pemilik'

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between bg-slate-900 px-4 py-3">
          <Brand />
          <div className="flex items-center gap-2">
            <span className="max-w-[10rem] truncate text-[11px] text-slate-400">
              {user ? `${user.name} · ${roleLabel}` : 'WhatsApp-first'}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
              aria-label="Keluar"
              title="Keluar"
            >
              <IconLogout className="h-4 w-4" />
            </button>
          </div>
        </div>
        <nav className="flex gap-1.5 overflow-x-auto px-3 py-2" aria-label="Navigasi utama">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => navClass(isActive, true)}>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <div className="lg:grid lg:grid-cols-[16rem_1fr]">
        <aside className="sticky top-0 hidden h-screen flex-col bg-slate-900 lg:flex">
          <div className="px-5 py-6">
            <Brand />
          </div>
          <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="Navigasi utama">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) => navClass(isActive)}
                >
                  <Icon className="h-[18px] w-[18px]" />
                  {item.label}
                </NavLink>
              )
            })}
          </nav>
          <div className="border-t border-slate-800 px-3 py-4">
            {user ? (
              <div className="mb-3 flex items-center gap-2.5 px-2">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-800 text-xs font-semibold text-emerald-300">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-xs font-medium text-slate-200">
                    {user.name}
                  </span>
                  <span className="block text-[11px] text-slate-500">{roleLabel}</span>
                </span>
              </div>
            ) : null}
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition hover:bg-slate-800/70 hover:text-slate-100"
            >
              <IconLogout className="h-4 w-4" /> Keluar
            </button>
            <p className="mt-3 px-2 text-[11px] leading-relaxed text-slate-600">
              EZKos v0.1.0 · Dashboard pengelola kost
            </p>
          </div>
        </aside>

        <main className="min-w-0">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
