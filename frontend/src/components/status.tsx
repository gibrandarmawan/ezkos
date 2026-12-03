import { Badge } from './ui'
import type { BadgeTone } from './ui'

const statuses: Record<string, { label: string; tone: BadgeTone }> = {
  VACANT: { label: 'Kosong', tone: 'emerald' },
  OCCUPIED: { label: 'Terisi', tone: 'sky' },
  UNDER_MAINTENANCE: { label: 'Perbaikan', tone: 'amber' },
  ACTIVE: { label: 'Aktif', tone: 'emerald' },
  EXPIRED: { label: 'Berakhir', tone: 'slate' },
  TERMINATED: { label: 'Dihentikan', tone: 'rose' },
  PENDING: { label: 'Menunggu', tone: 'amber' },
  VERIFIED: { label: 'Terverifikasi', tone: 'emerald' },
  REJECTED: { label: 'Ditolak', tone: 'rose' },
  OPEN: { label: 'Terbuka', tone: 'amber' },
  IN_PROGRESS: { label: 'Ditangani', tone: 'sky' },
  RESOLVED: { label: 'Selesai', tone: 'emerald' },
  LOW: { label: 'Rendah', tone: 'slate' },
  MEDIUM: { label: 'Sedang', tone: 'sky' },
  URGENT: { label: 'Mendesak', tone: 'rose' },
  OWNER: { label: 'Pemilik', tone: 'violet' },
  MANAGER: { label: 'Pengelola', tone: 'sky' },
  TENANT: { label: 'Penyewa', tone: 'slate' },
  SCHEDULED: { label: 'Terjadwal', tone: 'amber' },
  SENT: { label: 'Terkirim', tone: 'emerald' },
  FAILED: { label: 'Gagal', tone: 'rose' }
}

export function StatusBadge({ value }: { value: string }) {
  const status = statuses[value]
  if (!status) return <Badge>{value}</Badge>
  return <Badge tone={status.tone}>{status.label}</Badge>
}
