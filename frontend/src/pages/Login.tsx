import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Button, Field, Input } from '../components/ui'
import { IconLock } from '../components/icons'
import { useAuth } from '../lib/auth'
import { ApiError } from '../lib/api'

interface LocationState {
  from?: { pathname?: string }
}

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as LocationState | null)?.from?.pathname ?? '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (user) return <Navigate to={from} replace />

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      await login(email.trim(), password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Tidak dapat terhubung ke server. Periksa koneksi Anda.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-900 px-12 py-12 lg:flex">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-sky-500/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500 text-sm font-bold text-slate-900">
            EZ
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold tracking-tight text-white">EZKos</span>
            <span className="block text-[11px] text-slate-400">Property Manager</span>
          </span>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight text-white">
            Kelola kost Anda, tanpa ribet.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">
            Penyewa membayar dan melapor lewat WhatsApp. Anda memverifikasi, memantau hunian, dan
            melihat laporan dari satu dashboard.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-slate-300">
            <li className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Verifikasi bukti transfer penyewa
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Pantau unit kosong dan tunggakan
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Tangani laporan kerusakan lebih cepat
            </li>
          </ul>
        </div>

        <p className="relative text-[11px] text-slate-500">EZKos v0.1.0 · WhatsApp-first</p>
      </div>

      {/* Form panel */}
      <div className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500 text-sm font-bold text-slate-900">
              EZ
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight text-slate-900">
                EZKos
              </span>
              <span className="block text-[11px] text-slate-500">Property Manager</span>
            </span>
          </div>

          <div className="mb-6 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
            <IconLock className="h-4 w-4" /> Masuk pengelola
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Selamat datang kembali
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Masuk dengan akun pemilik atau pengelola kost Anda.
          </p>

          <form className="mt-8 space-y-4" onSubmit={onSubmit}>
            <Field label="Email">
              <Input
                type="email"
                name="email"
                autoComplete="username"
                placeholder="nama@email.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoFocus
              />
            </Field>

            <Field label="Kata sandi">
              <Input
                type="password"
                name="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </Field>

            {error ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </div>
            ) : null}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Memproses…' : 'Masuk'}
            </Button>
          </form>

          <p className="mt-6 text-xs leading-relaxed text-slate-400">
            Belum punya akun? Akun dashboard dibuat oleh pengelola lewat perintah{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-600">npm run user:create</code>{' '}
            di server.
          </p>
        </div>
      </div>
    </div>
  )
}
