import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import type { UnitStatus } from '../types'
import { formatCurrency } from '../lib/format'
import { PageHeader } from '../components/PageHeader'
import { Badge } from '../components/Badge'
import { Loading, EmptyState, ErrorBanner } from '../components/Feedback'
import { Modal } from '../components/Modal'
import { Button, Field, Input, Select } from '../components/Form'

const UNIT_STATUSES: UnitStatus[] = ['VACANT', 'OCCUPIED', 'UNDER_MAINTENANCE']

export function PropertyDetail() {
  const { id } = useParams<{ id: string }>()
  const { data: property, loading, error, reload } = useFetch(() => api.properties.get(id!), [id])
  const { data: units, reload: reloadUnits } = useFetch(() => api.units.listByProperty(id!), [id])
  const [showCreate, setShowCreate] = useState(false)

  function refreshAll() {
    reload()
    reloadUnits()
  }

  if (loading) return <Loading />
  if (error) return <ErrorBanner message={error} />
  if (!property) return <EmptyState label="Property not found." />

  return (
    <div>
      <Link to="/properties" className="text-xs font-medium text-[var(--color-brand)]">
        ← Back to properties
      </Link>

      <PageHeader
        title={property.name}
        description={`${property.address}, ${property.city} · Owner: ${property.owner?.name ?? '—'}`}
        actions={<Button onClick={() => setShowCreate(true)}>+ Add unit</Button>}
      />

      {(units?.length ?? 0) === 0 ? (
        <EmptyState label="Belum ada unit untuk properti ini." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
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
                  <tr key={unit.id}>
                    <td className="px-4 py-3 font-medium text-[var(--color-text)]">{unit.unitNumber}</td>
                    <td className="px-4 py-3 text-[var(--color-text-muted)]">{unit.floor ?? '—'}</td>
                    <td className="px-4 py-3 text-[var(--color-text)]">{formatCurrency(unit.rentAmount)}</td>
                    <td className="px-4 py-3">
                      <Badge>{unit.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-[var(--color-text-muted)]">
                      {activeLease?.tenant?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3">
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
    </div>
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
