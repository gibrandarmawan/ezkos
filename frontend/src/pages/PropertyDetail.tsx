import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Building2, Landmark, Pencil, Plus } from 'lucide-react'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import type { Property, Unit, UnitStatus } from '../types'
import { formatCurrency } from '../lib/format'
import { PageHeader } from '../components/PageHeader'
import { Badge } from '../components/Badge'
import { Loading, EmptyState, ErrorBanner } from '../components/Feedback'
import { Modal } from '../components/Modal'
import { Button, Field, Input, Select, Textarea } from '../components/Form'
import { EditUserModal } from '../components/EditUserModal'

const UNIT_STATUSES: UnitStatus[] = ['VACANT', 'OCCUPIED', 'UNDER_MAINTENANCE']

const LOGO_COLORS = ['#ea5b2d', '#1a9c7d', '#3b82f6', '#a855f7', '#e11d48', '#0891b2']

export function PropertyDetail() {
  const { id } = useParams<{ id: string }>()
  const { data: property, loading, error, reload } = useFetch(() => api.properties.get(id!), [id])
  const { data: units, reload: reloadUnits } = useFetch(() => api.units.listByProperty(id!), [id])
  const { data: users } = useFetch(() => api.users.list())
  const [showCreate, setShowCreate] = useState(false)
  const [showEditProfile, setShowEditProfile] = useState(false)
  const [editingTenantId, setEditingTenantId] = useState<string | null>(null)
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null)

  function refreshAll() {
    reload()
    reloadUnits()
  }

  if (loading) return <Loading />
  if (error) return <ErrorBanner message={error} />
  if (!property) return <EmptyState label="Property not found." />

  const hasBankInfo = property.bankName || property.bankAccountNumber

  return (
    <div>
      <Link
        to="/properties"
        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-brand)] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to properties
      </Link>

      <PageHeader
        title={property.name}
        description={`${property.address}, ${property.city} · Owner: ${property.owner?.name ?? '—'}`}
        icon={<Building2 className="h-5 w-5" />}
        actions={<Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4" /> Add unit</Button>}
      />

      <section className="mb-6 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-card)]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">Business profile</h2>
          <Button variant="secondary" className="!px-2.5 !py-1.5 !text-xs" onClick={() => setShowEditProfile(true)}>
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Button>
        </div>

        {property.description && (
          <p className="mb-4 text-sm text-[var(--color-text-muted)]">{property.description}</p>
        )}

        {hasBankInfo ? (
          <div className="flex items-start gap-3 rounded-[var(--radius-md)] bg-[var(--color-bg)] p-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
              <Landmark className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs text-[var(--color-text-muted)]">Rekening pembayaran</p>
              <p className="text-sm font-medium text-[var(--color-text)]">
                {property.bankName} · {property.bankAccountNumber}
              </p>
              <p className="text-xs text-[var(--color-text-muted)]">a.n. {property.bankAccountName}</p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-[var(--color-text-muted)]">
            Belum ada info rekening. Tambahkan agar tenant tahu ke mana harus transfer.
          </p>
        )}
      </section>

      {(units?.length ?? 0) === 0 ? (
        <EmptyState label="Belum ada unit untuk properti ini." />
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Unit</th>
                <th className="px-4 py-3 font-medium">Floor</th>
                <th className="px-4 py-3 font-medium">Rent</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Tenant</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {units!.map((unit) => {
                const activeLease = unit.leases?.[0]
                return (
                  <tr key={unit.id} className="transition-colors hover:bg-[var(--color-surface-hover)]">
                    <td className="px-4 py-3 font-medium text-[var(--color-text)]">{unit.unitNumber}</td>
                    <td className="px-4 py-3 text-[var(--color-text-muted)]">{unit.floor ?? '—'}</td>
                    <td className="px-4 py-3 text-[var(--color-text)]">{formatCurrency(unit.rentAmount)}</td>
                    <td className="px-4 py-3">
                      <Badge>{unit.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-[var(--color-text-muted)]">
                      {activeLease?.tenant ? (
                        <button
                          type="button"
                          onClick={() => setEditingTenantId(activeLease.tenant!.id)}
                          className="inline-flex items-center gap-1 text-[var(--color-text)] hover:text-[var(--color-brand)] hover:underline"
                        >
                          {activeLease.tenant.name}
                          <Pencil className="h-3 w-3 shrink-0 opacity-50" />
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <Select
                          value={unit.status}
                          onChange={async (e) => {
                            await api.units.update(unit.id, { status: e.target.value as UnitStatus })
                            refreshAll()
                          }}
                          className="!w-auto text-xs"
                        >
                          {UNIT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </Select>
                        <Button
                          variant="secondary"
                          className="!px-2.5 !py-1.5 !text-xs"
                          onClick={() => setEditingUnit(unit)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && (
        <CreateUnitModal
          propertyId={property.id}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false)
            refreshAll()
          }}
        />
      )}

      {showEditProfile && (
        <EditBusinessProfileModal
          property={property}
          onClose={() => setShowEditProfile(false)}
          onSaved={() => {
            setShowEditProfile(false)
            reload()
          }}
        />
      )}

      {editingTenantId && (() => {
        const tenant = users?.find((u) => u.id === editingTenantId)
        return tenant ? (
          <EditUserModal
            user={tenant}
            onClose={() => setEditingTenantId(null)}
            onSaved={() => {
              setEditingTenantId(null)
              refreshAll()
            }}
          />
        ) : null
      })()}

      {editingUnit && (
        <EditUnitModal
          unit={editingUnit}
          onClose={() => setEditingUnit(null)}
          onSaved={() => {
            setEditingUnit(null)
            refreshAll()
          }}
        />
      )}
    </div>
  )
}

function EditBusinessProfileModal({
  property,
  onClose,
  onSaved,
}: {
  property: Property
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState({
    description: property.description ?? '',
    logoColor: property.logoColor ?? LOGO_COLORS[0],
    bankName: property.bankName ?? '',
    bankAccountNumber: property.bankAccountNumber ?? '',
    bankAccountName: property.bankAccountName ?? '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await api.properties.update(property.id, form)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update business profile')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal title="Edit business profile" onClose={onClose}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        {error && <ErrorBanner message={error} />}

        <Field label="Logo color">
          <div className="flex gap-2">
            {LOGO_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setForm({ ...form, logoColor: c })}
                className={`h-8 w-8 rounded-full ring-offset-2 ring-offset-[var(--color-surface)] transition-shadow ${
                  form.logoColor === c ? 'ring-2 ring-[var(--color-text)]' : ''
                }`}
                style={{ backgroundColor: c }}
                aria-label={c}
              />
            ))}
          </div>
        </Field>

        <Field label="Description (optional)" hint="Tampil di dashboard, tidak terlihat oleh tenant.">
          <Textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </Field>

        <Field label="Bank name">
          <Input
            placeholder="BCA"
            value={form.bankName}
            onChange={(e) => setForm({ ...form, bankName: e.target.value })}
          />
        </Field>
        <Field label="Account number">
          <Input
            value={form.bankAccountNumber}
            onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })}
          />
        </Field>
        <Field label="Account holder name">
          <Input
            value={form.bankAccountName}
            onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })}
          />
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

function CreateUnitModal({
  propertyId,
  onClose,
  onCreated,
}: {
  propertyId: string
  onClose: () => void
  onCreated: () => void
}) {
  const [form, setForm] = useState({ unitNumber: '', floor: '', rentAmount: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await api.units.create({
        propertyId,
        unitNumber: form.unitNumber,
        floor: form.floor ? Number(form.floor) : null,
        rentAmount: Number(form.rentAmount),
      })
      onCreated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create unit')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal title="Add unit" onClose={onClose}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        {error && <ErrorBanner message={error} />}
        <Field label="Unit number">
          <Input
            required
            value={form.unitNumber}
            onChange={(e) => setForm({ ...form, unitNumber: e.target.value })}
          />
        </Field>
        <Field label="Floor (optional)">
          <Input
            type="number"
            value={form.floor}
            onChange={(e) => setForm({ ...form, floor: e.target.value })}
          />
        </Field>
        <Field label="Rent amount (IDR / month)">
          <Input
            required
            type="number"
            min={0}
            value={form.rentAmount}
            onChange={(e) => setForm({ ...form, rentAmount: e.target.value })}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : 'Create unit'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function EditUnitModal({
  unit,
  onClose,
  onSaved,
}: {
  unit: Unit
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState({
    unitNumber: unit.unitNumber,
    floor: unit.floor?.toString() ?? '',
    rentAmount: unit.rentAmount.toString(),
    status: unit.status,
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await api.units.update(unit.id, {
        unitNumber: form.unitNumber,
        floor: form.floor ? Number(form.floor) : null,
        rentAmount: Number(form.rentAmount),
        status: form.status,
      })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update unit')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal title={`Edit unit ${unit.unitNumber}`} onClose={onClose}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        {error && <ErrorBanner message={error} />}
        <Field label="Unit number">
          <Input
            required
            value={form.unitNumber}
            onChange={(e) => setForm({ ...form, unitNumber: e.target.value })}
          />
        </Field>
        <Field label="Floor (optional)">
          <Input
            type="number"
            value={form.floor}
            onChange={(e) => setForm({ ...form, floor: e.target.value })}
          />
        </Field>
        <Field label="Rent amount (IDR / month)">
          <Input
            required
            type="number"
            min={0}
            value={form.rentAmount}
            onChange={(e) => setForm({ ...form, rentAmount: e.target.value })}
          />
        </Field>
        <Field label="Status">
          <Select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as UnitStatus })}
          >
            {UNIT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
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
