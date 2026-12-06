import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import RequireAuth from './components/RequireAuth'
import { ToastProvider } from './components/Toast'
import { AuthProvider } from './lib/auth'
import Dashboard from './pages/Dashboard'
import Leases from './pages/Leases'
import Login from './pages/Login'
import Maintenance from './pages/Maintenance'
import Notifications from './pages/Notifications'
import Payments from './pages/Payments'
import Properties from './pages/Properties'
import Tenants from './pages/Tenants'
import Units from './pages/Units'

export default function App() {
  // Vite's BASE_URL is "/ezkos/" on Pages and "/" locally; React Router wants
  // no trailing slash.
  const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter basename={basename}>
          <Routes>
            <Route path="login" element={<Login />} />

            <Route element={<RequireAuth />}>
              <Route element={<Layout />}>
                <Route index element={<Dashboard />} />
                <Route path="properties" element={<Properties />} />
                <Route path="units" element={<Units />} />
                <Route path="tenants" element={<Tenants />} />
                <Route path="leases" element={<Leases />} />
                <Route path="payments" element={<Payments />} />
                <Route path="maintenance" element={<Maintenance />} />
                <Route path="notifications" element={<Notifications />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  )
}
