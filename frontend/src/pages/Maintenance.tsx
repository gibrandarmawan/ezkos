import { useState } from 'react'
import { AlertTriangle, Wrench } from 'lucide-react'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import type { MaintenanceStatus } from '../types'
import { formatDateTime } from '../lib/format'
import { PageHeader } from '../components/PageHeader'
import { Badge } from '../components/Badge'
import { Loading, EmptyState, ErrorBanner } from '../components/Feedback'
import { Select } from '../components/Form'

const STATUSES: MaintenanceStatus[] = ['OPEN', 'IN_PROGRESS', 'RESOLVED']

export function Maintenance() {
  const { data: requests, loading, error, reload } = useFetch(() => api.maintenance.list())
  const [filter, setFilter] = useState<MaintenanceStatus | 'ALL'>('ALL')

  const filtered = (requests ?? []).filter((r) => filter === 'ALL' || r.status === filter)

  async function handleStatusChange(id: string, status: MaintenanceStatus) {
    await api.maintenance.updateStatus(id, status)
    reload()
  }

  return (
    <div>
      <PageHeader
        title="Maintenance"
        description="Laporan kerusakan dari penyewa."
        icon={<Wrench className="h-5 w-5" />}
      />

      <div className="mb-4 flex gap-1.5">
        {(['ALL', ...STATUSES] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === s
                ? 'bg-[var(--color-brand)] text-white'
                : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]'
            }`}
          >
            {s === 'ALL' ? 'All' : s.replace('_', ' ')}
          </button>
        ))}
      </div>

      {loading && <Loading />}
      {error && <ErrorBanner message={error} />}

      {!loading && !error && filtered.length === 0 && (
        <EmptyState icon={<Wrench className="h-5 w-5" />} label="Tidak ada laporan kerusakan." />
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="space-y-3">
          {filtered.map((request) => (
            <div
              key={request.id}
              className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-card)] transition-shadow hover:shadow-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    {request.priority === 'URGENT' && (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-red-500" />
                    )}
                    <p className="font-medium text-[var(--color-text)]">{request.category}</p>
                    <Badge tone={request.priority === 'URGENT' ? 'red' : undefined}>{request.priority}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-[var(--color-text-muted)]">{request.description}</p>
                  <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                    {request.unit?.property?.name ?? '—'} · {request.unit?.unitNumber ?? '—'} ·{' '}
                    {request.tenant?.name ?? '—'} · {formatDateTime(request.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge>{request.status}</Badge>
                  <Select
                    value={request.status}
                    onChange={(e) => handleStatusChange(request.id, e.target.value as MaintenanceStatus)}
                    className="!w-auto text-xs"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s.replace('_', ' ')}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
