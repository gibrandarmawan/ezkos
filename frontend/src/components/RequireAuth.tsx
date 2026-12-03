import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Loading } from './ui'
import { useAuth } from '../lib/auth'

/** Sends anonymous visitors to /login and remembers where they were headed. */
export default function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-50">
        <Loading label="Memeriksa sesi…" />
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />

  return <Outlet />
}
