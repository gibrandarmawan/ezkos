import { useMemo, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Loading,
  Modal,
  PageHeader,
  Select,
  Table,
  Td,
  Th,
  Tr
} from '../components/ui'
import { StatusBadge } from '../components/status'
import { IconExternal, IconPlus, IconSearch } from '../components/icons'
import { useToast } from '../components/Toast'
import { api, mediaUrl } from '../lib/api'
import type { Payment } from '../lib/types'
import { useQuery } from '../lib/useQuery'
import { dateID, dueLabel, rupiah } from '../lib/format'

type FilterKey = 'queue' | 'pending' | 'verified' | 'rejected' | 'all'

const filters: { key: FilterKey; label: string }[] = [
  { key: 'queue', label: 'Perlu verifikasi' },
  { key: 'pending', label: 'Belum dibayar' },
  { key: 'verified', label: 'Terverifikasi' },
  { key: 'rejected', label: 'Ditolak' },
  { key: 'all', label: 'Semua' }
]

interface FormState {
  leaseId: string
  amount: string
  dueDate: string
}

function today(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`
}

export default function Payments() {
  const payments = useQuery(() => api.payments.list(), [])
  const leases = useQuery(() => api.leases.list(), [])
  const units = useQuery(() => api.units.list(), [])
  const toast = useToast()

  const [filter, setFilter] = useState<FilterKey>('queue')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<FormState>({ leaseId: '', amount: '', dueDate: today() })

  const activeLeases = (leases.data ?? []).filter((lease) => lease.status === 'ACTIVE')
  const unitById = new Map((units.data ?? []).map((unit) => [unit.id, unit]))

  const openCreate = () => {
    const first = activeLeases[0]
    setForm({
      leaseId: first?.id ?? '',
      amount: first ? String(first.monthlyRent) : '',
      dueDate: today()
    })
    setOpen(true)
  }

  const selectLease = (leaseId: string) => {
    const lease = activeLeases.find((item) => item.id === leaseId)
    setForm((current) => ({
      ...current,
      leaseId,
      amount: lease ? String(lease.monthlyRent) : current.amount
    }))
  }

  const counts = useMemo(() => {
    const list = payments.data ?? []
    return {
      queue: list.filter((payment) => payment.status === 'PENDING' && payment.proofUrl).length,
      pending: list.filter((payment) => payment.status === 'PENDING').length,
      verified: list.filter((payment) => payment.status === 'VERIFIED').length,
      rejected: list.filter((payment) => payment.status === 'REJECTED').length,
      all: list.length
    }
  }, [payments.data])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (payments.data ?? [])
      .filter((payment) => {
        if (filter === 'queue' && !(payment.status === 'PENDING' && payment.proofUrl)) return false
        if (filter === 'pending' && payment.status !== 'PENDING') return false
        if (filter === 'verified' && payment.status !== 'VERIFIED') return false
        if (filter === 'rejected' && payment.status !== 'REJECTED') return false
        if (!term) return true
        const unit = payment.lease ? unitById.get(payment.lease.unitId) : undefined
        return [payment.tenant?.name ?? '', unit?.unitNumber ?? '', unit?.property?.name ?? '']
          .join(' ')
          .toLowerCase()
          .includes(term)
      })
      .sort((a, b) => +new Date(b.dueDate) - +new Date(a.dueDate))
  }, [payments.data, filter, search, unitById])

  const filteredTotal = filtered.reduce((total, payment) => total + payment.amount, 0)

  const submit = async () => {
    const lease = activeLeases.find((item) => item.id === form.leaseId)
    if (!lease) {
      toast('Pilih sewa aktif terlebih dahulu.', 'error')
      return
    }
    if (!form.amount || !form.dueDate) {
      toast('Jumlah dan jatuh tempo wajib diisi.', 'error')
      return
    }

    setSaving(true)
    try {
      await api.payments.create({
        leaseId: lease.id,
        tenantId: lease.tenantId,
        amount: Number(form.amount) || 0,
        dueDate: new Date(`${form.dueDate}T00:00:00`).toISOString()
      })
      toast('Tagihan berhasil dibuat.')
      setOpen(false)
      await payments.reload()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Gagal membuat tagihan.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const decide = async (payment: Payment, status: 'VERIFIED' | 'REJECTED') => {
    const tenant = payment.tenant?.name ?? 'penyewa'
    const question =
      status === 'VERIFIED'
        ? `Verifikasi pembayaran ${tenant} sebesar ${rupiah(payment.amount)}?`
        : `Tolak bukti pembayaran ${tenant}? Penyewa akan diminta mengirim ulang.`
    if (!window.confirm(question)) return

    try {
      await api.payments.verify(payment.id, status)
      toast(
        status === 'VERIFIED'
          ? 'Pembayaran diverifikasi dan penyewa diberi tahu.'
          : 'Pembayaran ditolak dan penyewa diberi tahu.'
      )
      await payments.reload()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Gagal memperbarui pembayaran.', 'error')
    }
  }

  return (
    <>
      <PageHeader
        title="Pembayaran"
        description="Verifikasi bukti transfer yang dikirim penyewa via WhatsApp."
        actions={
          <Button size="sm" onClick={openCreate}>
            <IconPlus className="h-4 w-4" /> Buat tagihan
          </Button>
        }
      />

      <Card className="mb-5 p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5">
            {filters.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  filter === item.key
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {item.label}
                <span
                  className={`rounded-full px-1.5 text-[10px] ${
                    filter === item.key ? 'bg-white/20' : 'bg-white text-slate-500'
                  }`}
                >
                  {counts[item.key]}
                </span>
              </button>
            ))}
          </div>
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Cari penyewa atau unit"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>
      </Card>

      <Card>
        {payments.loading && !payments.data ? <Loading /> : null}
        {payments.error ? (
          <ErrorState message={payments.error} onRetry={() => void payments.reload()} />
        ) : null}

        {payments.data && filtered.length === 0 ? (
          <EmptyState
            title="Tidak ada pembayaran"
            description="Tagihan baru akan muncul di sini setelah dibuat oleh pengelola atau dikirim oleh penyewa."
          />
        ) : null}

        {filtered.length > 0 ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3 text-xs text-slate-500">
              <span>
                {filtered.length} tagihan · total{' '}
                <span className="font-semibold text-slate-700">{rupiah(filteredTotal)}</span>
              </span>
              <span>Bukti transfer disimpan permanen di server</span>
            </div>
            <Table>
              <thead>
                <tr>
                  <Th>Penyewa</Th>
                  <Th>Unit</Th>
                  <Th>Jumlah</Th>
                  <Th>Jatuh tempo</Th>
                  <Th>Bukti</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Aksi</Th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((payment) => {
                  const unit = payment.lease ? unitById.get(payment.lease.unitId) : undefined
                  return (
                    <Tr key={payment.id}>
                      <Td className="font-medium text-slate-900">
                        {payment.tenant?.name ?? '—'}
                      </Td>
                      <Td className="text-slate-600">
                        {unit ? `${unit.property?.name ?? ''} · ${unit.unitNumber}` : '—'}
                      </Td>
                      <Td className="font-medium">{rupiah(payment.amount)}</Td>
                      <Td className="text-slate-600">
                        <div>{dateID(payment.dueDate)}</div>
                        {payment.status === 'PENDING' ? (
                          <div
                            className={`text-xs ${
                              dueLabel(payment.dueDate).startsWith('Terlambat')
                                ? 'text-rose-500'
                                : 'text-slate-400'
                            }`}
                          >
                            {dueLabel(payment.dueDate)}
                          </div>
                        ) : null}
                      </Td>
                      <Td>
                        {payment.proofUrl ? (
                          <a
                            href={mediaUrl(payment.proofUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-700"
                          >
                            Lihat bukti <IconExternal className="h-3.5 w-3.5" />
                          </a>
                        ) : (
                          <Badge>Belum ada</Badge>
                        )}
                      </Td>
                      <Td>
                        <StatusBadge value={payment.status} />
                        {payment.paidAt ? (
                          <div className="mt-1 text-[11px] text-slate-400">
                            {dateID(payment.paidAt)}
                          </div>
                        ) : null}
                      </Td>
                      <Td className="text-right">
                        {payment.status === 'PENDING' ? (
                          <div className="inline-flex gap-1">
                            <Button
                              variant="success"
                              size="sm"
                              onClick={() => void decide(payment, 'VERIFIED')}
                            >
                              Verifikasi
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => void decide(payment, 'REJECTED')}
                            >
                              Tolak
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </Td>
                    </Tr>
                  )
                })}
              </tbody>
            </Table>
          </>
        ) : null}
      </Card>

      <Modal
        open={open}
        title="Buat tagihan sewa"
        description="Tagihan PENDING otomatis dipakai saat penyewa mengirim bukti transfer."
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button size="sm" disabled={saving} onClick={() => void submit()}>
              {saving ? 'Menyimpan…' : 'Simpan tagihan'}
            </Button>
          </>
        }
      >
        <Field label="Sewa aktif">
          <Select value={form.leaseId} onChange={(event) => selectLease(event.target.value)}>
            {activeLeases.length === 0 ? <option value="">Belum ada sewa aktif</option> : null}
            {activeLeases.map((lease) => {
              const unit = unitById.get(lease.unitId)
              return (
                <option key={lease.id} value={lease.id}>
                  {lease.tenant?.name ?? 'Penyewa'} — {unit?.unitNumber ?? 'Unit'}
                </option>
              )
            })}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Jumlah">
            <Input
              type="number"
              min={0}
              value={form.amount}
              onChange={(event) => setForm({ ...form, amount: event.target.value })}
              placeholder="900000"
            />
          </Field>
          <Field label="Jatuh tempo">
            <Input
              type="date"
              value={form.dueDate}
              onChange={(event) => setForm({ ...form, dueDate: event.target.value })}
            />
          </Field>
        </div>
      </Modal>
    </>
  )
}
