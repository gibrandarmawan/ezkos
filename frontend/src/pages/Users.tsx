import { useState } from 'react'
import { FileSpreadsheet, Pencil, Plus, Users as UsersIcon } from 'lucide-react'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import type { Role, User } from '../types'
import { formatDate } from '../lib/format'
import { PageHeader } from '../components/PageHeader'
import { Badge } from '../components/Badge'
import { Loading, EmptyState, ErrorBanner } from '../components/Feedback'
import { Modal } from '../components/Modal'
import { Button, Field, Input, Select } from '../components/Form'
import { ImportUsersModal } from '../components/ImportUsersModal'
import { EditUserModal } from '../components/EditUserModal'

const ROLES: Role[] = ['OWNER', 'MANAGER', 'TENANT']

export function Users() {
  const { data: users, loading, error, reload } = useFetch(() => api.users.list())
  const [showCreate, setShowCreate] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)

  return (
    <div>
      <PageHeader
        title="Users"
        description="Pemilik, pengelola, dan penyewa terdaftar."
        icon={<UsersIcon className="h-5 w-5" />}
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setShowImport(true)}>
              <FileSpreadsheet className="h-4 w-4" /> Import from Excel
            </Button>
            <Button onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4" /> Add user
            </Button>
          </div>
        }
      />

      {loading && <Loading />}
      {error && <ErrorBanner message={error} />}

      {!loading && !error && (users?.length ?? 0) === 0 && (
        <EmptyState icon={<UsersIcon className="h-5 w-5" />} label="Belum ada pengguna." />
      )}

      {!loading && !error && (users?.length ?? 0) > 0 && (
        <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">WhatsApp</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Joined</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {users!.map((user) => (
                <tr key={user.id} className="transition-colors hover:bg-[var(--color-surface-hover)]">
                  <td className="px-4 py-3 font-medium text-[var(--color-text)]">{user.name}</td>
                  <td className="px-4 py-3 text-[var(--color-text-muted)]">{user.phone}</td>
                  <td className="px-4 py-3 text-[var(--color-text-muted)]">{user.waPhone ?? '—'}</td>
                  <td className="px-4 py-3">
                    <Badge>{user.role}</Badge>
                  </td>
                  <td className="px-4 py-3 text-[var(--color-text-muted)]">{formatDate(user.createdAt)}</td>
                  <td className="px-4 py-3">
                    <Button
                      variant="secondary"
                      className="!px-2.5 !py-1.5 !text-xs"
                      onClick={() => setEditingUser(user)}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && (
        <CreateUserModal
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false)
            reload()
          }}
        />
      )}

      {showImport && (
        <ImportUsersModal
          onClose={() => setShowImport(false)}
          onImported={() => {
            reload()
          }}
        />
      )}

      {editingUser && (
        <EditUserModal
          user={editingUser}
          onClose={() => setEditingUser(null)}
          onSaved={() => {
            setEditingUser(null)
            reload()
          }}
        />
      )}
    </div>
  )
}

function CreateUserModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ name: '', phone: '', waPhone: '', role: 'TENANT' as Role })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await api.users.create({
        name: form.name,
        phone: form.phone,
        waPhone: form.waPhone || null,
        role: form.role,
      })
      onCreated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal title="Add user" onClose={onClose}>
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
        <Field label="WhatsApp number (optional)">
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
            {submitting ? 'Saving…' : 'Create user'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
