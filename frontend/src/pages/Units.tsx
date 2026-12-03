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
import type { Unit } from '../lib/types'
import { useQuery } from '../lib/useQuery'
import { rupiah } from '../lib/format'

interface FormState {
  propertyId: string
  unitNumber: string
  floor: string
  rentAmount: string
}

const emptyForm: FormState = { propertyId: '', unitNumber: '', floor: '', rentAmount: '' }

export default function Units() {
  const units = useQuery(() => api.units.list(), [])
  const properties = useQuery(() => api.properties.list(), [])
  const toast = useToast()

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Unit | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [saving, setSaving] = useState(false)

  const [propertyFilter, setPropertyFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')

  const propertyOptions = properties.data ?? []

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm, propertyId: propertyOptions[0]?.id ?? '' })
    setOpen(true)
  }

  const openEdit = (unit: Unit) => {
    setEditing(unit)
    setForm({
      propertyId: unit.propertyId,
      unitNumber: unit.unitNumber,
      floor: unit.floor === null ? '' : String(unit.floor),
      rentAmount: String(unit.rentAmount)
    })
    setOpen(true)
  }

  const submit = async () => {
    if (!form.unitNumber.trim()) {
      toast('Nomor unit wajib diisi.', 'error')
      return
    }
    if (!editing && !form.propertyId) {
      toast('Pilih properti terlebih dahulu.', 'error')
      return
    }
    setSaving(true)
    try {
      const floor = form.floor === '' ? null : Number(form.floor)
      const rentAmount = Number(form.rentAmount) || 0

      if (editing) {
        await api.units.update(editing.id, {
          unitNumber: form.unitNumber.trim(),
          floor,
          rentAmount
        })
        toast('Unit berhasil diperbarui.')
      } else {
        await api.units.create({
          propertyId: form.propertyId,
          unitNumber: form.unitNumber.trim(),
          floor,
          rentAmount
        })
        toast('Unit berhasil ditambahkan.')
      }
      setOpen(false)
      await units.reload()
      await properties.reload()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Gagal menyimpan unit.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (unit: Unit) => {
    if (!window.confirm(`Hapus unit ${unit.unitNumber}?`)) return
    try {
      await api.units.remove(unit.id)
      toast('Unit dihapus.')
      await units.reload()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Gagal menghapus unit.', 'error')
    }
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (units.data ?? []).filter((unit) => {
      if (propertyFilter !== 'all' && unit.propertyId !== propertyFilter) return false
      if (statusFilter !== 'all' && unit.status !== statusFilter) return false
      if (!term) return true
      const tenant = unit.leases?.[0]?.tenant?.name ?? ''
      return [unit.unitNumber, unit.property?.name ?? '', tenant]
        .join(' ')
        .toLowerCase()
        .includes(term)
    })
  }, [units.data, propertyFilter, statusFilter, search])

  return (
    <>
      <PageHeader
        title="Unit"
        description="Status unit dikelola otomatis oleh sewa dan tiket kerusakan."
        actions={
          <Button size="sm" onClick={openCreate}>
            <IconPlus className="h-4 w-4" /> Tambah unit
          </Button>
        }
      />

      <Card className="mb-5 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Cari unit, properti, atau penyewa"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <Select value={propertyFilter} onChange={(event) => setPropertyFilter(event.target.value)}>
            <option value="all">Semua properti</option>
            {propertyOptions.map((property) => (
              <option key={property.id} value={property.id}>
                {property.name}
              </option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="all">Semua status</option>
            <option value="VACANT">Kosong</option>
            <option value="OCCUPIED">Terisi</option>
            <option value="UNDER_MAINTENANCE">Perbaikan</option>
          </Select>
        </div>
      </Card>

      <Card>
        {units.loading && !units.data ? <Loading /> : null}
        {units.error ? <ErrorState message={units.error} onRetry={() => void units.reload()} /> : null}

        {units.data && filtered.length === 0 ? (
          <EmptyState
            title="Tidak ada unit"
            description="Ubah filter atau tambahkan unit baru untuk properti Anda."
          />
        ) : null}

        {filtered.length > 0 ? (
          <Table>
            <thead>
              <tr>
                <Th>Properti</Th>
                <Th>Unit</Th>
                <Th>Lantai</Th>
                <Th>Sewa / bulan</Th>
                <Th>Status</Th>
                <Th>Penyewa</Th>
                <Th className="text-right">Aksi</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((unit) => {
                const tenant = unit.leases?.[0]?.tenant
                return (
                  <Tr key={unit.id}>
                    <Td className="text-slate-600">{unit.property?.name ?? '—'}</Td>
                    <Td className="font-medium text-slate-900">{unit.unitNumber}</Td>
                    <Td className="text-slate-600">{unit.floor ?? '—'}</Td>
                    <Td className="font-medium">{rupiah(unit.rentAmount)}</Td>
                    <Td>
                      <StatusBadge value={unit.status} />
                    </Td>
                    <Td className="text-slate-600">
                      {tenant ? (
                        <div>
                          <div className="font-medium text-slate-800">{tenant.name}</div>
                          <div className="text-xs text-slate-400">{tenant.phone}</div>
                        </div>
                      ) : (
                        '—'
                      )}
                    </Td>
                    <Td className="text-right">
                      <div className="inline-flex gap-1">
                        <Button variant="secondary" size="sm" onClick={() => openEdit(unit)}>
                          Edit
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => void remove(unit)}>
                          Hapus
                        </Button>
                      </div>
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
        title={editing ? `Edit unit ${editing.unitNumber}` : 'Tambah unit'}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button size="sm" disabled={saving} onClick={() => void submit()}>
              {saving ? 'Menyimpan…' : 'Simpan'}
            </Button>
          </>
        }
      >
        <Field label="Properti">
          <Select
            value={form.propertyId}
            disabled={Boolean(editing)}
            onChange={(event) => setForm({ ...form, propertyId: event.target.value })}
          >
            {propertyOptions.length === 0 ? <option value="">Belum ada properti</option> : null}
            {propertyOptions.map((property) => (
              <option key={property.id} value={property.id}>
                {property.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Nomor unit">
            <Input
              value={form.unitNumber}
              onChange={(event) => setForm({ ...form, unitNumber: event.target.value })}
              placeholder="A1"
            />
          </Field>
          <Field label="Lantai">
            <Input
              type="number"
              min={0}
              value={form.floor}
              onChange={(event) => setForm({ ...form, floor: event.target.value })}
              placeholder="1"
            />
          </Field>
          <Field label="Sewa / bulan">
            <Input
              type="number"
              min={0}
              value={form.rentAmount}
              onChange={(event) => setForm({ ...form, rentAmount: event.target.value })}
              placeholder="900000"
            />
          </Field>
        </div>
        {editing ? (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
            Status unit saat ini: <StatusBadge value={editing.status} />. Status berubah otomatis
            saat sewa dibuat/diakhiri atau tiket kerusakan dibuat/diselesaikan.
          </p>
        ) : null}
      </Modal>
    </>
  )
}
