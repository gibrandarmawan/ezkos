import { useState } from 'react'
import { Home } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { Button, Field, Input } from '../components/Form'
import { ErrorBanner } from '../components/Feedback'

export function Login() {
  const { login } = useAuth()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await login(phone, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-brand)] text-white shadow-sm">
            <Home className="h-6 w-6" />
          </div>
          <p className="text-lg font-semibold text-[var(--color-text)]">EZKos</p>
          <p className="text-sm text-[var(--color-text-muted)]">Selamat datang kembali</p>
        </div>

        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-card)]">
          <form className="space-y-4" onSubmit={handleSubmit}>
            {error && <ErrorBanner message={error} />}
            <Field label="Nomor telepon">
              <Input
                required
                autoFocus
                placeholder="6281234567890"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </Field>
            <Field label="Kata sandi">
              <Input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Masuk…' : 'Masuk'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
