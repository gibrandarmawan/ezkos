import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import { formatCurrency, formatDateTime } from '../lib/format'
import { StatCard } from '../components/StatCard'
import { Badge } from '../components/Badge'
import { Loading } from '../components/Feedback'
import { ErrorBanner } from '../components/Feedback'
import { PageHeader } from '../components/PageHeader'

export function Overview() {
  const properties = useFetch(() => api.properties.list())
  const payments = useFetch(() => api.payments.list())
  const maintenance = useFetch(() => api.maintenance.list())
  const leases = useFetch(() => api.leases.list())

  const loading = properties.loading || payments.loading || maintenance.loading || leases.loading
  const error = properties.error || payments.error || maintenance.error || leases.error

  if (loading) return <Loading label="Loading dashboard…" />
  if (error) return <ErrorBanner message={error} />

  const allUnits = (properties.data ?? []).flatMap((p) => p.units ?? [])
  const occupied = allUnits.filter((u) => u.status === 'OCCUPIED').length
  const occupancyRate = allUnits.length ? Math.round((occupied / allUnits.length) * 100) : 0

  const pendingPayments = (payments.data ?? []).filter((p) => p.status === 'PENDING')
  const pendingAmount = pendingPayments.reduce((sum, p) => sum + p.amount, 0)

  const verifiedThisData = (payments.data ?? []).filter((p) => p.status === 'VERIFIED')
  const revenueVerified = verifiedThisData.reduce((sum, p) => sum + p.amount, 0)

  const openMaintenance = (maintenance.data ?? []).filter((m) => m.status !== 'RESOLVED')
  const urgentMaintenance = openMaintenance.filter((m) => m.priority === 'URGENT')

  const activeLeases = (leases.data ?? []).filter((l) => l.status === 'ACTIVE')

  const recentMaintenance = [...(maintenance.data ?? [])].slice(0, 5)
  const recentPending = [...pendingPayments]
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
    .slice(0, 5)

  return (
    <div>
      <PageHeader title="Overview" description="Ringkasan seluruh properti, sewa, dan pembayaran." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Properties"
          value={properties.data?.length ?? 0}
          hint={`${allUnits.length} total units`}
        />
        <StatCard
          label="Occupancy rate"
          value={`${occupancyRate}%`}
          hint={`${occupied}/${allUnits.length} units occupied`}
        />
        <StatCard
          label="Active leases"
          value={activeLeases.length}
          hint={`${leases.data?.length ?? 0} total leases`}
        />
        <StatCard
          label="Pending payments"
          value={pendingPayments.length}
          hint={formatCurrency(pendingAmount)}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Verified revenue" value={formatCurrency(revenueVerified)} />
        <StatCard
          label="Open maintenance"
          value={openMaintenance.length}
          hint={`${urgentMaintenance.length} urgent`}
        />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--color-text)]">Upcoming payments due</h2>
            <Link to="/payments" className="text-xs font-medium text-[var(--color-brand)]">
              View all
            </Link>
          </div>
          {recentPending.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--color-text-muted)]">No pending payments.</p>
          ) : (
            <ul className="divide-y divide-[var(--color-border)]">
              {recentPending.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-[var(--color-text)]">{p.tenant?.name ?? 'Unknown'}</p>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Due {formatDateTime(p.dueDate)} · {p.lease?.unit?.unitNumber ?? '—'}
                    </p>
                  </div>
                  <span className="font-medium text-[var(--color-text)]">{formatCurrency(p.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--color-text)]">Recent maintenance requests</h2>
            <Link to="/maintenance" className="text-xs font-medium text-[var(--color-brand)]">
              View all
            </Link>
          </div>
          {recentMaintenance.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--color-text-muted)]">No maintenance requests.</p>
          ) : (
            <ul className="divide-y divide-[var(--color-border)]">
              {recentMaintenance.map((m) => (
                <li key={m.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-[var(--color-text)]">{m.category}</p>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {m.unit?.unitNumber ?? '—'} · {formatDateTime(m.createdAt)}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <Badge tone={m.priority === 'URGENT' ? 'red' : undefined}>{m.priority}</Badge>
                    <Badge>{m.status}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
