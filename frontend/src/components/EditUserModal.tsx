import { useState } from 'react'
import { api } from '../lib/api'
import type { Role, User } from '../types'
import { Modal } from './Modal'
import { Button, Field, Input, Select } from './Form'
import { ErrorBanner } from './Feedback'

const ROLES: Role[] = ['OWNER', 'MANAGER', 'TENANT']

export function EditUserModal({
  user,
  onClose,
  onSaved,
}: {
  user: User
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState({
    name: user.name,
    phone: user.phone,
    waPhone: user.waPhone ?? '',
    role: user.role,
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await api.users.update(user.id, {
        name: form.name,
        phone: form.phone,
        waPhone: form.waPhone || null,
        role: form.role,
      })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal title="Edit user" onClose={onClose}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        {error && <ErrorBanner message={error} />}
        <Field label="Name">
          <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Phone">
          <Input
            required
            placeholder="6281234567890"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </Field>
        <Field label="WhatsApp number (optional)" hint="Diperlukan agar pengguna bisa berinteraksi lewat WhatsApp.">
          <Input
            placeholder="6281234567890"
            value={form.waPhone}
            onChange={(e) => setForm({ ...form, waPhone: e.target.value })}
          />
        </Field>
        <Field label="Role">
          <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
