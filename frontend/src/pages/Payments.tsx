import { useState } from 'react'
import { Plus, Wallet } from 'lucide-react'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import type { Payment, PaymentStatus } from '../types'
import { formatCurrency, formatDate } from '../lib/format'
import { PageHeader } from '../components/PageHeader'
import { Badge } from '../components/Badge'
import { Loading, EmptyState, ErrorBanner } from '../components/Feedback'
import { Modal } from '../components/Modal'
import { Button, Field, Input, Select } from '../components/Form'

const FILTERS: { label: string; value: PaymentStatus | 'ALL' }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Verified', value: 'VERIFIED' },
  { label: 'Rejected', value: 'REJECTED' },
]

export function Payments() {
  const { data: payments, loading, error, reload } = useFetch(() => api.payments.list())
  const leases = useFetch(() => api.leases.list())
  const [filter, setFilter] = useState<PaymentStatus | 'ALL'>('PENDING')
  const [showCreate, setShowCreate] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const activeLeases = (leases.data ?? []).filter((l) => l.status === 'ACTIVE')

  const filtered = (payments ?? []).filter((p) => filter === 'ALL' || p.status === filter)

  async function handleVerify(payment: Payment, status: 'VERIFIED' | 'REJECTED') {
    setBusyId(payment.id)
    try {
      await api.payments.verify(payment.id, status, payment.proofUrl)
      reload()
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <PageHeader
        title="Payments"
        description="Verifikasi bukti pembayaran dan kelola tagihan."
        icon={<Wallet className="h-5 w-5" />}
        actions={
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" /> New bill
          </Button>
        }
      />

      <div className="mb-4 flex gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === f.value
                ? 'bg-[var(--color-brand)] text-white'
                : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading && <Loading />}
      {error && <ErrorBanner message={error} />}

      {!loading && !error && filtered.length === 0 && (
        <EmptyState icon={<Wallet className="h-5 w-5" />} label="Tidak ada data pembayaran." />
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Tenant</th>
                <th className="px-4 py-3 font-medium">Unit</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Due date</th>
                <th className="px-4 py-3 font-medium">Proof</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {filtered.map((payment) => (
                <tr key={payment.id} className="transition-colors hover:bg-[var(--color-surface-hover)]">
                  <td className="px-4 py-3 font-medium text-[var(--color-text)]">
                    {payment.tenant?.name ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-[var(--color-text-muted)]">
                    {payment.lease?.unit?.unitNumber ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-[var(--color-text)]">{formatCurrency(payment.amount)}</td>
                  <td className="px-4 py-3 text-[var(--color-text-muted)]">{formatDate(payment.dueDate)}</td>
                  <td className="px-4 py-3">
                    {payment.proofUrl ? (
                      <a
                        href={payment.proofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-[var(--color-brand)]"
                      >
                        View proof
                      </a>
                    ) : (
                      <span className="text-xs text-[var(--color-text-muted)]">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge>{payment.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {payment.status === 'PENDING' && (
                      <div className="flex gap-1.5">
                        <Button
                          className="!px-2 !py-1 !text-xs"
                          disabled={busyId === payment.id}
                          onClick={() => handleVerify(payment, 'VERIFIED')}
                        >
                          Verify
                        </Button>
                        <Button
                          variant="danger"
                          className="!px-2 !py-1 !text-xs"
                          disabled={busyId === payment.id}
                          onClick={() => handleVerify(payment, 'REJECTED')}
                        >
                          Reject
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
        <CreateBillModal
          leases={activeLeases}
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

function CreateBillModal({
  leases,
  onClose,
  onCreated,
}: {
  leases: { id: string; tenantId: string; monthlyRent: number; tenant?: { name: string }; unit?: { unitNumber: string } }[]
  onClose: () => void
  onCreated: () => void
}) {
  const [form, setForm] = useState({ leaseId: '', amount: '', dueDate: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function selectLease(leaseId: string) {
    const lease = leases.find((l) => l.id === leaseId)
    setForm({ ...form, leaseId, amount: lease ? String(lease.monthlyRent) : form.amount })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const lease = leases.find((l) => l.id === form.leaseId)
    if (!lease) return
    setSubmitting(true)
    setError(null)
    try {
      await api.payments.create({
        leaseId: lease.id,
        tenantId: lease.tenantId,
        amount: Number(form.amount),
        dueDate: form.dueDate,
      })
      onCreated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create bill')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal title="New bill" onClose={onClose}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        {error && <ErrorBanner message={error} />}
        <Field label="Lease">
          <Select required value={form.leaseId} onChange={(e) => selectLease(e.target.value)}>
            <option value="" disabled>
              Select active lease…
            </option>
            {leases.map((l) => (
              <option key={l.id} value={l.id}>
                {l.tenant?.name ?? l.tenantId} · {l.unit?.unitNumber ?? ''}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Amount (IDR)">
          <Input
            required
            type="number"
            min={0}
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
          />
        </Field>
        <Field label="Due date">
          <Input
            required
            type="date"
            value={form.dueDate}
            onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : 'Create bill'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
