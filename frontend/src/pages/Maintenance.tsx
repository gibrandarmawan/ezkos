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
  Textarea
} from '../components/ui'
import { StatusBadge } from '../components/status'
import { IconPlus, IconSearch } from '../components/icons'
import { useToast } from '../components/Toast'
import { api } from '../lib/api'
import type { MaintenanceRequest, MaintenanceStatus, Priority } from '../lib/types'
import { useQuery } from '../lib/useQuery'
import { dateID, dateTimeID } from '../lib/format'

const columns: { status: MaintenanceStatus; label: string; dot: string }[] = [
  { status: 'OPEN', label: 'Terbuka', dot: 'bg-amber-500' },
  { status: 'IN_PROGRESS', label: 'Ditangani', dot: 'bg-sky-500' },
  { status: 'RESOLVED', label: 'Selesai', dot: 'bg-emerald-500' }
]

const categories = ['AC', 'Air / Bocor', 'Listrik', 'Lainnya']

interface FormState {
  unitId: string
  tenantId: string
  category: string
  description: string
  priority: Priority
}

const emptyForm: FormState = {
  unitId: '',
  tenantId: '',
  category: categories[0],
  description: '',
  priority: 'MEDIUM'
}

export default function Maintenance() {
  const tickets = useQuery(() => api.maintenance.list(), [])
  const units = useQuery(() => api.units.list(), [])
  const users = useQuery(() => api.users.list(), [])
  const toast = useToast()

  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')

  const tenants = (users.data ?? []).filter((user) => user.role === 'TENANT')
  const unitOptions = units.data ?? []

  const unitLabels = new Map(
    unitOptions.map((unit) => [
      unit.id,
      `${unit.property?.name ?? 'Properti'} · ${unit.unitNumber}`
    ])
  )

  const openCreate = () => {
    setForm({
      ...emptyForm,
      unitId: unitOptions[0]?.id ?? '',
      tenantId: tenants[0]?.id ?? ''
    })
    setOpen(true)
  }

  const submit = async () => {
    if (!form.unitId || !form.tenantId) {
      toast('Pilih unit dan penyewa terlebih dahulu.', 'error')
      return
    }
    if (form.description.trim().length < 3) {
      toast('Deskripsi kerusakan wajib diisi.', 'error')
      return
    }

    setSaving(true)
    try {
      await api.maintenance.create({
        unitId: form.unitId,
        tenantId: form.tenantId,
        category: form.category,
        description: form.description.trim(),
        priority: form.priority
      })
      toast('Tiket dibuat dan unit ditandai dalam perbaikan.')
      setOpen(false)
      await Promise.all([tickets.reload(), units.reload()])
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Gagal membuat tiket.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const advance = async (ticket: MaintenanceRequest, status: MaintenanceStatus) => {
    const question =
      status === 'RESOLVED'
        ? 'Tandai kerusakan ini selesai? Unit akan kembali terisi.'
        : 'Mulai tangani kerusakan ini?'
    if (!window.confirm(question)) return

    try {
      await api.maintenance.update(ticket.id, status)
      toast(status === 'RESOLVED' ? 'Tiket selesai, unit kembali terisi.' : 'Tiket sedang ditangani.')
      await Promise.all([tickets.reload(), units.reload()])
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Gagal memperbarui tiket.', 'error')
    }
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return tickets.data ?? []
    return (tickets.data ?? []).filter((ticket) =>
      [
        ticket.category,
        ticket.description,
        ticket.tenant?.name ?? '',
        ticket.unit?.property?.name ?? '',
        ticket.unit?.unitNumber ?? ''
      ]
        .join(' ')
        .toLowerCase()
        .includes(term)
    )
  }, [tickets.data, search])

  return (
    <>
      <PageHeader
        title="Kerusakan"
        description="Laporan dari penyewa via WhatsApp. Unit otomatis ditandai dalam perbaikan."
        actions={
          <Button size="sm" onClick={openCreate}>
            <IconPlus className="h-4 w-4" /> Buat tiket
          </Button>
        }
      />

      <Card className="mb-5 p-4">
        <div className="relative">
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            className="pl-9"
            placeholder="Cari tiket, unit, atau penyewa"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </Card>

      {tickets.loading && !tickets.data ? <Loading /> : null}
      {tickets.error ? (
        <Card>
          <ErrorState message={tickets.error} onRetry={() => void tickets.reload()} />
        </Card>
      ) : null}

      {tickets.data && filtered.length === 0 ? (
        <Card>
          <EmptyState
            title="Tidak ada laporan kerusakan"
            description="Laporan baru dari penyewa akan muncul di papan ini."
          />
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        {columns.map((column) => {
          const items = filtered.filter((ticket) => ticket.status === column.status)
          return (
            <section key={column.status} className="flex flex-col rounded-2xl bg-slate-100/70 p-3">
              <header className="flex items-center justify-between px-2 py-1.5">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${column.dot}`} />
                  <h2 className="text-sm font-semibold text-slate-700">{column.label}</h2>
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-500">
                  {items.length}
                </span>
              </header>

              <div className="mt-2 flex-1 space-y-2.5">
                {items.map((ticket) => (
                  <article key={ticket.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{ticket.category}</h3>
                      <StatusBadge value={ticket.priority} />
                    </div>
                    <p className="mt-1.5 line-clamp-3 text-sm text-slate-600">
                      {ticket.description}
                    </p>
                    <p className="mt-3 text-xs text-slate-500">
                      {ticket.unit?.property?.name ?? unitLabels.get(ticket.unitId) ?? 'Properti'} ·{' '}
                      {ticket.unit?.unitNumber ?? '—'}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
                      <span>{ticket.tenant?.name ?? 'Penyewa'}</span>
                      <span>{dateID(ticket.createdAt)}</span>
                    </div>

                    {ticket.status === 'OPEN' ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="mt-3 w-full"
                        onClick={() => void advance(ticket, 'IN_PROGRESS')}
                      >
                        Mulai tangani
                      </Button>
                    ) : null}
                    {ticket.status === 'IN_PROGRESS' ? (
                      <Button
                        variant="success"
                        size="sm"
                        className="mt-3 w-full"
                        onClick={() => void advance(ticket, 'RESOLVED')}
                      >
                        Tandai selesai
                      </Button>
                    ) : null}
                    {ticket.status === 'RESOLVED' ? (
                      <Badge tone="emerald" className="mt-3">
                        Selesai {dateTimeID(ticket.resolvedAt)}
                      </Badge>
                    ) : null}
                  </article>
                ))}

                {items.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-400">
                    Tidak ada tiket
                  </p>
                ) : null}
              </div>
            </section>
          )
        })}
      </div>

      <Modal
        open={open}
        title="Buat tiket kerusakan"
        description="Gunakan ini untuk laporan yang masuk di luar WhatsApp."
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button size="sm" disabled={saving} onClick={() => void submit()}>
              {saving ? 'Menyimpan…' : 'Simpan tiket'}
            </Button>
          </>
        }
      >
        <Field label="Unit">
          <Select
            value={form.unitId}
            onChange={(event) => setForm({ ...form, unitId: event.target.value })}
          >
            {unitOptions.length === 0 ? <option value="">Belum ada unit</option> : null}
            {unitOptions.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.property?.name ?? 'Properti'} · {unit.unitNumber}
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
                {tenant.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kategori">
            <Select
              value={form.category}
              onChange={(event) => setForm({ ...form, category: event.target.value })}
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Prioritas">
            <Select
              value={form.priority}
              onChange={(event) => setForm({ ...form, priority: event.target.value as Priority })}
            >
              <option value="LOW">Rendah</option>
              <option value="MEDIUM">Sedang</option>
              <option value="URGENT">Mendesak</option>
            </Select>
          </Field>
        </div>
        <Field label="Deskripsi">
          <Textarea
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            placeholder="AC kamar tidak dingin sejak kemarin."
          />
        </Field>
      </Modal>
    </>
  )
}
