import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, Plus } from 'lucide-react'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import type { Property, User } from '../types'
import { PageHeader } from '../components/PageHeader'
import { Loading, EmptyState, ErrorBanner } from '../components/Feedback'
import { Modal } from '../components/Modal'
import { Button, Field, Input, Select } from '../components/Form'

export function Properties() {
  const { data: properties, loading, error, reload } = useFetch(() => api.properties.list())
  const users = useFetch(() => api.users.list())
  const [showCreate, setShowCreate] = useState(false)

  return (
    <div>
      <PageHeader
        title="Properties"
        description="Semua properti yang dikelola."
        icon={<Building2 className="h-5 w-5" />}
        actions={
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" /> Add property
          </Button>
        }
      />

      {loading && <Loading />}
      {error && <ErrorBanner message={error} />}

      {!loading && !error && (properties?.length ?? 0) === 0 && (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          label="Belum ada properti. Tambahkan properti pertama Anda."
        />
      )}

      {!loading && !error && (properties?.length ?? 0) > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {properties!.map((p) => (
            <PropertyCard key={p.id} property={p} />
          ))}
        </div>
      )}

      {showCreate && (
        <CreatePropertyModal
          users={users.data ?? []}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false)
            reload()
          }}
        />
      )}
    </div>
  )
}

function PropertyCard({ property }: { property: Property }) {
  const units = property.units ?? []
  const occupied = units.filter((u) => u.status === 'OCCUPIED').length
  const initials = property.name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <Link
      to={`/properties/${property.id}`}
      className="block rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:border-[var(--color-brand)] hover:shadow-md"
    >
      <div className="flex items-center gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-sm font-bold text-white"
          style={{ backgroundColor: property.logoColor || 'var(--color-brand)' }}
        >
          {initials}
        </div>
        <div className="min-w-0">
          <p className="truncate font-semibold text-[var(--color-text)]">{property.name}</p>
          <p className="truncate text-sm text-[var(--color-text-muted)]">
            {property.address}, {property.city}
          </p>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between text-sm">
        <span className="text-[var(--color-text-muted)]">
          {occupied}/{units.length || property.totalUnits} occupied
        </span>
        <span className="text-[var(--color-text-muted)]">Owner: {property.owner?.name ?? '—'}</span>
      </div>
    </Link>
  )
}

function CreatePropertyModal({
  users,
  onClose,
  onCreated,
}: {
  users: User[]
  onClose: () => void
  onCreated: () => void
}) {
  const [form, setForm] = useState({ ownerId: '', name: '', address: '', city: '', totalUnits: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const ownerOptions = users.filter((u) => u.role === 'OWNER' || u.role === 'MANAGER')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await api.properties.create({
        ownerId: form.ownerId,
        name: form.name,
        address: form.address,
        city: form.city,
        totalUnits: Number(form.totalUnits),
      })
      onCreated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create property')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal title="Add property" onClose={onClose}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        {error && <ErrorBanner message={error} />}
        <Field label="Owner">
          <Select
            required
            value={form.ownerId}
            onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
          >
            <option value="" disabled>
              Select owner…
            </option>
            {ownerOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.role})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Property name">
          <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Address">
          <Input
            required
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </Field>
        <Field label="City">
          <Input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
        </Field>
        <Field label="Total units">
          <Input
            required
            type="number"
            min={0}
            value={form.totalUnits}
            onChange={(e) => setForm({ ...form, totalUnits: e.target.value })}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : 'Create property'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
