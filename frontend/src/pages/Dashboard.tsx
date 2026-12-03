import { Link } from 'react-router-dom'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  SectionTitle,
  StatCard,
  Table,
  Td,
  Th,
  Tr
} from '../components/ui'
import { StatusBadge } from '../components/status'
import {
  IconBell,
  IconDoor,
  IconFile,
  IconRefresh,
  IconUsers,
  IconWallet,
  IconWrench
} from '../components/icons'
import { api } from '../lib/api'
import { useQuery } from '../lib/useQuery'
import { dateID, dueLabel, rupiah } from '../lib/format'

export default function Dashboard() {
  const summary = useQuery(() => api.reports.summary(), [])
  const payments = useQuery(() => api.payments.list(), [])
  const tickets = useQuery(() => api.maintenance.list(), [])
  const units = useQuery(() => api.units.list(), [])

  const queries = [summary, payments, tickets, units]
  const error = queries.map((query) => query.error).find(Boolean) ?? null

  const reloadAll = () => {
    void Promise.all(queries.map((query) => query.reload()))
  }

  if (summary.loading && !summary.data) return <Loading />
  if (error && !summary.data) return <ErrorState message={error} onRetry={reloadAll} />

  const s = summary.data
  if (!s) return <ErrorState message="Ringkasan tidak tersedia." onRetry={reloadAll} />

  const unitLabels = new Map(
    (units.data ?? []).map((unit) => [
      unit.id,
      `${unit.property?.name ?? 'Properti'} · ${unit.unitNumber}`
    ])
  )

  const proofQueue = (payments.data ?? [])
    .filter((payment) => payment.status === 'PENDING' && payment.proofUrl)
    .sort((a, b) => +new Date(a.dueDate) - +new Date(b.dueDate))
    .slice(0, 5)

  const activeTickets = (tickets.data ?? [])
    .filter((ticket) => ticket.status !== 'RESOLVED')
    .slice(0, 5)

  const occupancy = [
    { label: 'Terisi', value: s.occupied, color: 'bg-sky-500' },
    { label: 'Kosong', value: s.vacant, color: 'bg-emerald-500' },
    { label: 'Perbaikan', value: s.underMaintenance, color: 'bg-amber-500' }
  ]

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`Ringkasan operasional kost · ${s.month}`}
        actions={
          <Button variant="secondary" size="sm" onClick={reloadAll}>
            <IconRefresh className="h-4 w-4" /> Muat ulang
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pendapatan bulan ini"
          value={rupiah(s.revenue)}
          hint={`Target sewa aktif ${rupiah(s.expected)}`}
          tone="emerald"
          icon={<IconWallet className="h-5 w-5" />}
        />
        <StatCard
          label="Tunggakan"
          value={rupiah(s.outstanding)}
          hint={`${s.pendingPayments} tagihan belum lunas`}
          tone="rose"
          icon={<IconWallet className="h-5 w-5" />}
        />
        <StatCard
          label="Tingkat hunian"
          value={`${s.occupancyRate}%`}
          hint={`${s.occupied} dari ${s.totalUnits} unit terisi`}
          tone="sky"
          icon={<IconDoor className="h-5 w-5" />}
        />
        <StatCard
          label="Unit kosong"
          value={s.vacant}
          hint={`${s.underMaintenance} unit dalam perbaikan`}
          tone="amber"
          icon={<IconDoor className="h-5 w-5" />}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <SectionTitle
            action={
              <Link to="/payments" className="text-xs font-medium text-emerald-600 hover:text-emerald-700">
                Lihat semua
              </Link>
            }
          >
            Bukti pembayaran menunggu verifikasi
          </SectionTitle>
          {proofQueue.length === 0 ? (
            <EmptyState
              title="Tidak ada bukti baru"
              description="Bukti transfer yang dikirim penyewa lewat WhatsApp akan muncul di sini."
            />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Penyewa</Th>
                  <Th>Unit</Th>
                  <Th>Jumlah</Th>
                  <Th>Jatuh tempo</Th>
                </tr>
              </thead>
              <tbody>
                {proofQueue.map((payment) => (
                  <Tr key={payment.id}>
                    <Td className="font-medium text-slate-900">
                      {payment.tenant?.name ?? 'Penyewa'}
                    </Td>
                    <Td className="text-slate-600">
                      {unitLabels.get(payment.lease?.unitId ?? '') ?? '—'}
                    </Td>
                    <Td className="font-medium">{rupiah(payment.amount)}</Td>
                    <Td className="text-slate-600">
                      <div>{dateID(payment.dueDate)}</div>
                      <div className="text-xs text-slate-400">{dueLabel(payment.dueDate)}</div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        <Card>
          <SectionTitle>Komposisi unit</SectionTitle>
          <div className="space-y-4 px-5 py-5">
            <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
              {occupancy.map((segment) =>
                segment.value > 0 ? (
                  <div
                    key={segment.label}
                    className={segment.color}
                    style={{ width: `${(segment.value / Math.max(s.totalUnits, 1)) * 100}%` }}
                  />
                ) : null
              )}
            </div>
            <ul className="space-y-2 text-sm">
              {occupancy.map((segment) => (
                <li key={segment.label} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-slate-600">
                    <span className={`h-2 w-2 rounded-full ${segment.color}`} />
                    {segment.label}
                  </span>
                  <span className="font-medium text-slate-900">{segment.value} unit</span>
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 border-t border-slate-100 pt-2">
                <span className="text-slate-600">Total</span>
                <span className="font-medium text-slate-900">{s.totalUnits} unit</span>
              </li>
            </ul>

            <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
              <div>
                <p className="text-xs text-slate-500">Bukti menunggu</p>
                <p className="mt-0.5 text-lg font-semibold text-slate-900">{s.proofsToVerify}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Tiket aktif</p>
                <p className="mt-0.5 text-lg font-semibold text-slate-900">{s.openTickets}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Penyewa</p>
                <p className="mt-0.5 text-lg font-semibold text-slate-900">{s.tenantCount}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Sewa aktif</p>
                <p className="mt-0.5 text-lg font-semibold text-slate-900">{s.activeLeases}</p>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <SectionTitle
          action={
            <Link to="/maintenance" className="text-xs font-medium text-emerald-600 hover:text-emerald-700">
              Lihat semua
            </Link>
          }
        >
          Kerusakan yang perlu ditangani
        </SectionTitle>
        {activeTickets.length === 0 ? (
          <EmptyState
            title="Tidak ada tiket aktif"
            description="Laporan kerusakan dari penyewa via WhatsApp akan tampil di sini."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {activeTickets.map((ticket) => (
              <li key={ticket.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <IconWrench className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {ticket.category} · {ticket.unit?.property?.name ?? 'Properti'}{' '}
                    {ticket.unit?.unitNumber ?? ''}
                  </p>
                  <p className="truncate text-xs text-slate-500">{ticket.description}</p>
                </div>
                <StatusBadge value={ticket.priority} />
                <StatusBadge value={ticket.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="mt-6 flex flex-wrap gap-2">
        <Link
          to="/payments"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          <IconBell className="h-4 w-4" /> Verifikasi pembayaran
        </Link>
        <Link
          to="/leases"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          <IconFile className="h-4 w-4" /> Kelola sewa
        </Link>
        <Link
          to="/tenants"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          <IconUsers className="h-4 w-4" /> Data penyewa
        </Link>
      </div>
    </>
  )
}
