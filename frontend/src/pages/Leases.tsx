import { useMemo, useState } from 'react'
import {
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
import { IconPlus, IconSearch } from '../components/icons'
import { useToast } from '../components/Toast'
import { api } from '../lib/api'
import type { Lease } from '../lib/types'
import { useQuery } from '../lib/useQuery'
import { dateID, rupiah } from '../lib/format'

function isoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`
}

interface FormState {
  unitId: string
  tenantId: string
  startDate: string
  endDate: string
  monthlyRent: string
}

function initialForm(): FormState {
  const start = new Date()
  const end = new Date(start)
  end.setFullYear(end.getFullYear() + 1)
  return {
    unitId: '',
    tenantId: '',
    startDate: isoDate(start),
    endDate: isoDate(end),
    monthlyRent: ''
  }
}

export default function Leases() {
  const leases = useQuery(() => api.leases.list(), [])
  const units = useQuery(() => api.units.list(), [])
  const users = useQuery(() => api.users.list(), [])
  const toast = useToast()

  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<FormState>(initialForm)
  const [saving, setSaving] = useState(false)
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')

  const tenants = (users.data ?? []).filter((user) => user.role === 'TENANT')
  const vacantUnits = (units.data ?? []).filter((unit) => unit.status === 'VACANT')
  const unitById = new Map((units.data ?? []).map((unit) => [unit.id, unit]))

  const openCreate = () => {
    setForm({ ...initialForm(), unitId: vacantUnits[0]?.id ?? '', tenantId: tenants[0]?.id ?? '' })
    setOpen(true)
  }

  const selectUnit = (unitId: string) => {
    const unit = unitById.get(unitId)
    setForm((current) => ({
      ...current,
      unitId,
      monthlyRent: unit ? String(unit.rentAmount) : current.monthlyRent
    }))
  }

  const submit = async () => {
    if (!form.unitId || !form.tenantId) {
      toast('Pilih unit dan penyewa terlebih dahulu.', 'error')
      return
    }
    if (!form.startDate || !form.endDate || form.endDate <= form.startDate) {
      toast('Tanggal selesai harus setelah tanggal mulai.', 'error')
      return
    }

    setSaving(true)
    try {
      await api.leases.create({
        unitId: form.unitId,
        tenantId: form.tenantId,
        startDate: new Date(`${form.startDate}T00:00:00`).toISOString(),
        endDate: new Date(`${form.endDate}T23:59:59`).toISOString(),
        monthlyRent: Number(form.monthlyRent) || 0
      })
      toast('Sewa dibuat. Unit ditandai sebagai terisi.')
      setOpen(false)
      await Promise.all([leases.reload(), units.reload()])
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Gagal membuat sewa.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const terminate = async (lease: Lease) => {
    const tenantName = lease.tenant?.name ?? 'penyewa ini'
    if (!window.confirm(`Akhiri sewa ${tenantName}? Unit akan ditandai kosong.`)) return
    try {
      await api.leases.update(lease.id, 'TERMINATED')
      toast('Sewa diakhiri dan unit dikosongkan.')
      await Promise.all([leases.reload(), units.reload()])
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Gagal mengakhiri sewa.', 'error')
    }
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (leases.data ?? []).filter((lease) => {
      if (statusFilter !== 'all' && lease.status !== statusFilter) return false
      if (!term) return true
      const tenant = lease.tenant?.name ?? ''
      const unit = unitById.get(lease.unitId)
      return [tenant, unit?.unitNumber ?? '', unit?.property?.name ?? '']
        .join(' ')
        .toLowerCase()
        .includes(term)
    })
  }, [leases.data, statusFilter, search, unitById])

  return (
    <>
      <PageHeader
        title="Sewa"
        description="Membuat sewa otomatis menandai unit terisi; mengakhiri sewa mengosongkannya."
        actions={
          <Button size="sm" onClick={openCreate}>
            <IconPlus className="h-4 w-4" /> Buat sewa
          </Button>
        }
      />

      <Card className="mb-5 p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Cari penyewa atau unit"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="all">Semua status</option>
            <option value="ACTIVE">Aktif</option>
            <option value="EXPIRED">Berakhir</option>
            <option value="TERMINATED">Dihentikan</option>
          </Select>
        </div>
      </Card>

      <Card>
        {leases.loading && !leases.data ? <Loading /> : null}
        {leases.error ? (
          <ErrorState message={leases.error} onRetry={() => void leases.reload()} />
        ) : null}

        {leases.data && filtered.length === 0 ? (
          <EmptyState
            title="Belum ada sewa"
            description="Buat sewa untuk unit yang kosong agar penyewa bisa mengirim bukti bayar."
          />
        ) : null}

        {filtered.length > 0 ? (
          <Table>
            <thead>
              <tr>
                <Th>Penyewa</Th>
                <Th>Unit</Th>
                <Th>Periode</Th>
                <Th>Sewa / bulan</Th>
                <Th>Status</Th>
                <Th className="text-right">Aksi</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((lease) => {
                const unit = unitById.get(lease.unitId)
                return (
                  <Tr key={lease.id}>
                    <Td className="font-medium text-slate-900">
                      {lease.tenant?.name ?? '—'}
                    </Td>
                    <Td className="text-slate-600">
                      {unit ? `${unit.property?.name ?? ''} · ${unit.unitNumber}` : '—'}
                    </Td>
                    <Td className="text-slate-600">
                      {dateID(lease.startDate)} – {dateID(lease.endDate)}
                    </Td>
                    <Td className="font-medium">{rupiah(lease.monthlyRent)}</Td>
                    <Td>
                      <StatusBadge value={lease.status} />
                    </Td>
                    <Td className="text-right">
                      {lease.status === 'ACTIVE' ? (
                        <Button variant="secondary" size="sm" onClick={() => void terminate(lease)}>
                          Akhiri sewa
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </Td>
                  </Tr>
                )
              })}
            </tbody>
          </Table>
        ) : null}
      </Card>

      <Modal
        open={open}
        title="Buat sewa baru"
        description="Hanya unit kosong yang dapat disewakan."
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button size="sm" disabled={saving} onClick={() => void submit()}>
              {saving ? 'Menyimpan…' : 'Simpan sewa'}
            </Button>
          </>
        }
      >
        <Field label="Unit" hint={`${vacantUnits.length} unit kosong tersedia`}>
          <Select value={form.unitId} onChange={(event) => selectUnit(event.target.value)}>
            {vacantUnits.length === 0 ? <option value="">Tidak ada unit kosong</option> : null}
            {vacantUnits.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.property?.name ?? 'Properti'} · {unit.unitNumber} — {rupiah(unit.rentAmount)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Penyewa">
          <Select
            value={form.tenantId}
            onChange={(event) => setForm({ ...form, tenantId: event.target.value })}
          >
            {tenants.length === 0 ? <option value="">Belum ada penyewa</option> : null}
            {tenants.map((tenant) => (
              <option key={tenant.id} value={tenant.id}>
                {tenant.name} — {tenant.phone}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mulai">
            <Input
              type="date"
              value={form.startDate}
              onChange={(event) => setForm({ ...form, startDate: event.target.value })}
            />
          </Field>
          <Field label="Selesai">
            <Input
              type="date"
              value={form.endDate}
              onChange={(event) => setForm({ ...form, endDate: event.target.value })}
            />
          </Field>
        </div>
        <Field label="Sewa per bulan">
          <Input
            type="number"
            min={0}
            value={form.monthlyRent}
            onChange={(event) => setForm({ ...form, monthlyRent: event.target.value })}
            placeholder="900000"
          />
        </Field>
      </Modal>
    </>
  )
}
