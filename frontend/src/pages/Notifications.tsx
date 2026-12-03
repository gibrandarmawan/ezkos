import { useMemo, useState } from 'react'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  SectionTitle,
  Select,
  Table,
  Td,
  Th,
  Tr
} from '../components/ui'
import { StatusBadge } from '../components/status'
import { IconBell, IconRefresh } from '../components/icons'
import { useToast } from '../components/Toast'
import { useAuth } from '../lib/auth'
import { api } from '../lib/api'
import { useQuery } from '../lib/useQuery'
import { dateTimeID } from '../lib/format'

const typeLabels: Record<string, string> = {
  rent_due: 'Pengingat sewa',
  rent_overdue: 'Sewa terlambat',
  payment_verified: 'Pembayaran diverifikasi',
  payment_rejected: 'Pembayaran ditolak',
  maintenance_new: 'Tiket kerusakan baru',
  maintenance_in_progress: 'Tiket ditangani',
  maintenance_resolved: 'Tiket selesai'
}

function typeLabel(type: string): string {
  return typeLabels[type.split(':')[0]] ?? type
}

export default function Notifications() {
  const notifications = useQuery(() => api.notifications.list(), [])
  const toast = useToast()
  const { user } = useAuth()

  const [statusFilter, setStatusFilter] = useState('all')
  const [running, setRunning] = useState(false)

  const filtered = useMemo(
    () =>
      (notifications.data ?? []).filter(
        (notification) => statusFilter === 'all' || notification.status === statusFilter
      ),
    [notifications.data, statusFilter]
  )

  const runReminders = async () => {
    const confirmed = window.confirm(
      'Jalankan pengecekan pengingat sekarang?\n\nPesan WhatsApp nyata akan dikirim ke penyewa yang tagihannya mendekati/melewati jatuh tempo.'
    )
    if (!confirmed) return

    setRunning(true)
    try {
      const result = await api.notifications.runReminders()
      toast(
        `Pengecekan selesai: ${result.reminders.queuedReminders} pengingat dibuat, ` +
          `${result.dispatch.sent} terkirim, ${result.dispatch.failed} gagal.`
      )
      await notifications.reload()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Gagal menjalankan pengingat.', 'error')
    } finally {
      setRunning(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Notifikasi"
        description="Antrian pesan WhatsApp keluar: pengingat sewa dan kabar status."
        actions={
          user?.role === 'MANAGER' ? (
            <Button size="sm" onClick={() => void runReminders()} disabled={running}>
              <IconRefresh className="h-4 w-4" />
              {running ? 'Menjalankan…' : 'Jalankan pengingat'}
            </Button>
          ) : undefined
        }
      />

      <Card className="mb-5 border-emerald-100 bg-emerald-50/60 p-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-white p-2 text-emerald-600">
            <IconBell className="h-5 w-5" />
          </div>
          <div className="text-sm text-emerald-900">
            <p className="font-medium">Pengingat otomatis berjalan setiap hari pukul 08.00 WIB.</p>
            <p className="mt-1 text-emerald-800/80">
              Tagihan dibuat otomatis H-3 jatuh tempo (dapat diubah lewat{' '}
              <code className="rounded bg-white px-1 py-0.5 text-xs">REMINDER_DAYS_BEFORE</code>),
              lalu pesan dikirim oleh worker notifikasi. Tombol di atas menjalankan pengecekan
              secara manual.
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <SectionTitle
          action={
            <Select
              className="h-8 w-40 py-0 text-xs"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">Semua status</option>
              <option value="SCHEDULED">Terjadwal</option>
              <option value="SENT">Terkirim</option>
              <option value="FAILED">Gagal</option>
            </Select>
          }
        >
          Riwayat notifikasi
        </SectionTitle>

        {notifications.loading && !notifications.data ? <Loading /> : null}
        {notifications.error ? (
          <ErrorState message={notifications.error} onRetry={() => void notifications.reload()} />
        ) : null}

        {notifications.data && filtered.length === 0 ? (
          <EmptyState
            title="Belum ada notifikasi"
            description="Pengingat sewa dan pemberitahuan status akan tercatat di sini."
          />
        ) : null}

        {filtered.length > 0 ? (
          <Table>
            <thead>
              <tr>
                <Th>Waktu</Th>
                <Th>Penerima</Th>
                <Th>Jenis</Th>
                <Th>Pesan</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((notification) => (
                <Tr key={notification.id}>
                  <Td className="whitespace-nowrap text-slate-600">
                    {dateTimeID(notification.sentAt ?? notification.scheduledAt)}
                  </Td>
                  <Td className="text-slate-700">{notification.user?.name ?? '—'}</Td>
                  <Td className="whitespace-nowrap text-slate-600">
                    {typeLabel(notification.type)}
                  </Td>
                  <Td className="max-w-md">
                    <p className="line-clamp-2 text-slate-600">{notification.message}</p>
                  </Td>
                  <Td>
                    <StatusBadge value={notification.status} />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ) : null}
      </Card>
    </>
  )
}
