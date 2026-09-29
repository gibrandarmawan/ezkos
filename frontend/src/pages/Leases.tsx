import { useState } from 'react'
import { ClipboardList, Plus } from 'lucide-react'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import type { LeaseStatus } from '../types'
import { formatCurrency, formatDate } from '../lib/format'
import { PageHeader } from '../components/PageHeader'
import { Badge } from '../components/Badge'
import { Loading, EmptyState, ErrorBanner } from '../components/Feedback'
import { Modal } from '../components/Modal'
import { Button, Field, Input, Select } from '../components/Form'

export function Leases() {
  const { data: leases, loading, error, reload } = useFetch(() => api.leases.list())
  const properties = useFetch(() => api.properties.list())
  const users = useFetch(() => api.users.list())
  const [showCreate, setShowCreate] = useState(false)

  const vacantUnits = (properties.data ?? [])
    .flatMap((p) => (p.units ?? []).map((u) => ({ ...u, propertyName: p.name })))
    .filter((u) => u.status === 'VACANT')
  const tenants = (users.data ?? []).filter((u) => u.role === 'TENANT')

  async function handleStatusChange(id: string, status: LeaseStatus) {
    await api.leases.updateStatus(id, status)
    reload()
  }

  return (
    <div>
      <PageHeader
        title="Leases"
        description="Semua kontrak sewa aktif dan riwayatnya."
        icon={<ClipboardList className="h-5 w-5" />}
        actions={
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" /> New lease
          </Button>
        }
      />

      {loading && <Loading />}
      {error && <ErrorBanner message={error} />}

      {!loading && !error && (leases?.length ?? 0) === 0 && (
        <EmptyState icon={<ClipboardList className="h-5 w-5" />} label="Belum ada kontrak sewa." />
      )}

      {!loading && !error && (leases?.length ?? 0) > 0 && (
        <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Tenant</th>
                <th className="px-4 py-3 font-medium">Unit</th>
                <th className="px-4 py-3 font-medium">Period</th>
                <th className="px-4 py-3 font-medium">Monthly rent</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {leases!.map((lease) => (
                <tr key={lease.id} className="transition-colors hover:bg-[var(--color-surface-hover)]">
                  <td className="px-4 py-3 font-medium text-[var(--color-text)]">
                    {lease.tenant?.name ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-[var(--color-text-muted)]">
                    {lease.unit?.unitNumber ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-[var(--color-text-muted)]">
                    {formatDate(lease.startDate)} – {formatDate(lease.endDate)}
                  </td>
                  <td className="px-4 py-3 text-[var(--color-text)]">
                    {formatCurrency(lease.monthlyRent)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge>{lease.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {lease.status === 'ACTIVE' && (
                      <div className="flex gap-1.5">
                        <Button
                          variant="secondary"
                          className="!px-2 !py-1 !text-xs"
                          onClick={() => handleStatusChange(lease.id, 'EXPIRED')}
                        >
                          Mark expired
                        </Button>
                        <Button
                          variant="danger"
                          className="!px-2 !py-1 !text-xs"
                          onClick={() => handleStatusChange(lease.id, 'TERMINATED')}
                        >
                          Terminate
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && (
        <CreateLeaseModal
          units={vacantUnits}
          tenants={tenants}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false)
            reload()
            properties.reload()
          }}
        />
      )}
    </div>
  )
}

function CreateLeaseModal({
  units,
  tenants,
  onClose,
  onCreated,
}: {
  units: { id: string; unitNumber: string; propertyName: string; rentAmount: number }[]
  tenants: { id: string; name: string }[]
  onClose: () => void
  onCreated: () => void
}) {
  const [form, setForm] = useState({ unitId: '', tenantId: '', startDate: '', endDate: '', monthlyRent: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function selectUnit(unitId: string) {
    const unit = units.find((u) => u.id === unitId)
    setForm({ ...form, unitId, monthlyRent: unit ? String(unit.rentAmount) : form.monthlyRent })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await api.leases.create({
        unitId: form.unitId,
        tenantId: form.tenantId,
        startDate: form.startDate,
        endDate: form.endDate,
        monthlyRent: Number(form.monthlyRent),
      })
      onCreated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create lease')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal title="New lease" onClose={onClose}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        {error && <ErrorBanner message={error} />}
        <Field label="Vacant unit">
          <Select required value={form.unitId} onChange={(e) => selectUnit(e.target.value)}>
            <option value="" disabled>
              Select unit…
            </option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.propertyName} · {u.unitNumber}
              </option>
            ))}
          </Select>
          {units.length === 0 && (
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">No vacant units available.</p>
          )}
        </Field>
        <Field label="Tenant">
          <Select required value={form.tenantId} onChange={(e) => setForm({ ...form, tenantId: e.target.value })}>
            <option value="" disabled>
              Select tenant…
            </option>
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Start date">
            <Input
              required
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            />
          </Field>
          <Field label="End date">
            <Input
              required
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            />
          </Field>
        </div>
        <Field label="Monthly rent (IDR)">
          <Input
            required
            type="number"
            min={0}
            value={form.monthlyRent}
            onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting || units.length === 0}>
            {submitting ? 'Saving…' : 'Create lease'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
