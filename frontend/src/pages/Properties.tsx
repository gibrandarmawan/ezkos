import { useState } from 'react'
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
  Select
} from '../components/ui'
import { IconBuilding, IconPlus } from '../components/icons'
import { useToast } from '../components/Toast'
import { api } from '../lib/api'
import type { Property } from '../lib/types'
import { useQuery } from '../lib/useQuery'
import { initials, rupiah } from '../lib/format'

interface FormState {
  ownerId: string
  name: string
  address: string
  city: string
  totalUnits: string
}

const emptyForm: FormState = { ownerId: '', name: '', address: '', city: '', totalUnits: '' }

export default function Properties() {
  const properties = useQuery(() => api.properties.list(), [])
  const users = useQuery(() => api.users.list(), [])
  const toast = useToast()

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Property | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [saving, setSaving] = useState(false)

  const owners = (users.data ?? []).filter((user) => user.role === 'OWNER')

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm, ownerId: owners[0]?.id ?? '' })
    setOpen(true)
  }

  const openEdit = (property: Property) => {
    setEditing(property)
    setForm({
      ownerId: property.ownerId,
      name: property.name,
      address: property.address,
      city: property.city,
      totalUnits: String(property.totalUnits)
    })
    setOpen(true)
  }

  const submit = async () => {
    if (!form.name.trim() || !form.address.trim() || !form.city.trim()) {
      toast('Nama, alamat, dan kota wajib diisi.', 'error')
      return
    }
    if (!editing && !form.ownerId) {
      toast('Pilih pemilik properti terlebih dahulu.', 'error')
      return
    }

    setSaving(true)
    try {
      const payload = {
        ownerId: form.ownerId,
        name: form.name.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        totalUnits: Number(form.totalUnits) || 0
      }
      if (editing) {
        await api.properties.update(editing.id, payload)
        toast('Properti berhasil diperbarui.')
      } else {
        await api.properties.create(payload)
        toast('Properti berhasil ditambahkan.')
      }
      setOpen(false)
      await properties.reload()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Gagal menyimpan properti.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (property: Property) => {
    if (!window.confirm(`Hapus properti "${property.name}"? Unit terkait juga akan terhapus.`)) return
    try {
      await api.properties.remove(property.id)
      toast('Properti dihapus.')
      await properties.reload()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Gagal menghapus properti.', 'error')
    }
  }

  return (
    <>
      <PageHeader
        title="Properti"
        description="Daftar kos dan gedung yang dikelola beserta kepemilikannya."
        actions={
          <Button size="sm" onClick={openCreate}>
            <IconPlus className="h-4 w-4" /> Tambah properti
          </Button>
        }
      />

      {properties.loading && !properties.data ? <Loading /> : null}
      {properties.error ? (
        <Card>
          <ErrorState message={properties.error} onRetry={() => void properties.reload()} />
        </Card>
      ) : null}

      {properties.data && properties.data.length === 0 ? (
        <Card>
          <EmptyState
            title="Belum ada properti"
            description="Tambahkan kos pertama Anda untuk mulai mencatat unit dan penyewa."
            action={
              <Button size="sm" onClick={openCreate}>
                <IconPlus className="h-4 w-4" /> Tambah properti
              </Button>
            }
          />
        </Card>
      ) : null}

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {(properties.data ?? []).map((property) => {
          const occupied = property.units.filter((unit) => unit.status === 'OCCUPIED').length
          const vacant = property.units.filter((unit) => unit.status === 'VACANT').length
          const maintenance = property.units.filter(
            (unit) => unit.status === 'UNDER_MAINTENANCE'
          ).length
          const rents = property.units.map((unit) => unit.rentAmount)
          const minRent = rents.length > 0 ? Math.min(...rents) : 0

          return (
            <Card key={property.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <IconBuilding className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                  {property.city}
                </span>
              </div>

              <h3 className="mt-4 text-base font-semibold text-slate-900">{property.name}</h3>
              <p className="mt-1 line-clamp-2 text-sm text-slate-500">{property.address}</p>

              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-violet-50 text-[11px] font-semibold text-violet-700">
                  {initials(property.owner?.name ?? '?')}
                </span>
                <span className="text-xs text-slate-500">
                  Pemilik · <span className="font-medium text-slate-700">{property.owner?.name}</span>
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                <div>
                  <p className="text-lg font-semibold text-sky-700">{occupied}</p>
                  <p className="text-[11px] text-slate-500">Terisi</p>
                </div>
                <div>
                  <p className="text-lg font-semibold text-emerald-700">{vacant}</p>
                  <p className="text-[11px] text-slate-500">Kosong</p>
                </div>
                <div>
                  <p className="text-lg font-semibold text-amber-700">{maintenance}</p>
                  <p className="text-[11px] text-slate-500">Perbaikan</p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                <span>{property.units.length} unit terdaftar</span>
                <span>{minRent > 0 ? `mulai ${rupiah(minRent)}` : 'Belum ada sewa'}</span>
              </div>

              <div className="mt-4 flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => openEdit(property)}>
                  Edit
                </Button>
                <Button variant="ghost" size="sm" onClick={() => void remove(property)}>
                  Hapus
                </Button>
              </div>
            </Card>
          )
        })}
      </div>

      <Modal
        open={open}
        title={editing ? 'Edit properti' : 'Tambah properti'}
        description="Data properti dipakai untuk pengelompokan unit dan laporan pemilik."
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
        <Field label="Nama properti">
          <Input
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            placeholder="Kos Melati"
          />
        </Field>
        <Field label="Alamat">
          <Input
            value={form.address}
            onChange={(event) => setForm({ ...form, address: event.target.value })}
            placeholder="Jl. Dipatiukur No. 12"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kota">
            <Input
              value={form.city}
              onChange={(event) => setForm({ ...form, city: event.target.value })}
              placeholder="Bandung"
            />
          </Field>
          <Field label="Jumlah unit">
            <Input
              type="number"
              min={0}
              value={form.totalUnits}
              onChange={(event) => setForm({ ...form, totalUnits: event.target.value })}
              placeholder="10"
            />
          </Field>
        </div>
        <Field label="Pemilik">
          <Select
            value={form.ownerId}
            disabled={Boolean(editing)}
            onChange={(event) => setForm({ ...form, ownerId: event.target.value })}
          >
            {owners.length === 0 ? <option value="">Belum ada pemilik</option> : null}
            {owners.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.name}
              </option>
            ))}
          </Select>
        </Field>
      </Modal>
    </>
  )
}
