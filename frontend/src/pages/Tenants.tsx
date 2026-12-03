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
import { useAuth } from '../lib/auth'
import { api } from '../lib/api'
import type { Role } from '../lib/types'
import { useQuery } from '../lib/useQuery'
import { dateID } from '../lib/format'

interface FormState {
  name: string
  phone: string
  waPhone: string
  role: Role
  email: string
  password: string
}

const emptyForm: FormState = {
  name: '',
  phone: '',
  waPhone: '',
  role: 'TENANT',
  email: '',
  password: ''
}

const isStaffRole = (role: Role) => role === 'OWNER' || role === 'MANAGER'

export default function Tenants() {
  const users = useQuery(() => api.users.list(), [])
  const toast = useToast()
  const { user } = useAuth()
  const canCreateStaff = user?.role === 'MANAGER'

  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [roleFilter, setRoleFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!form.name.trim() || !form.phone.trim()) {
      toast('Nama dan nomor telepon wajib diisi.', 'error')
      return
    }
    if (isStaffRole(form.role)) {
      if (!form.email.trim() || !form.email.includes('@')) {
        toast('Email wajib diisi untuk akun pemilik atau pengelola.', 'error')
        return
      }
      if (form.password.length < 8) {
        toast('Kata sandi minimal 8 karakter.', 'error')
        return
      }
    }
    setSaving(true)
    try {
      await api.users.create({
        name: form.name.trim(),
        phone: form.phone.trim(),
        waPhone: form.waPhone.trim() || null,
        role: form.role,
        ...(isStaffRole(form.role)
          ? { email: form.email.trim().toLowerCase(), password: form.password }
          : {})
      })
      toast(
        isStaffRole(form.role)
          ? 'Akun berhasil dibuat. Pengguna dapat masuk dengan email dan kata sandi tersebut.'
          : 'Pengguna berhasil ditambahkan.'
      )
      setOpen(false)
      setForm(emptyForm)
      await users.reload()
    } catch (error) {
      toast(
        error instanceof Error ? error.message : 'Gagal menambahkan pengguna.',
        'error'
      )
    } finally {
      setSaving(false)
    }
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (users.data ?? []).filter((user) => {
      if (roleFilter !== 'all' && user.role !== roleFilter) return false
      if (!term) return true
      return [user.name, user.phone, user.waPhone ?? '', user.email ?? '']
        .join(' ')
        .toLowerCase()
        .includes(term)
    })
  }, [users.data, roleFilter, search])

  return (
    <>
      <PageHeader
        title="Penyewa & Pengguna"
        description="Penyewa yang mendaftar lewat WhatsApp otomatis muncul di sini."
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <IconPlus className="h-4 w-4" /> Tambah pengguna
          </Button>
        }
      />

      <Card className="mb-5 p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Cari nama atau nomor"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <Select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
            <option value="all">Semua peran</option>
            <option value="TENANT">Penyewa</option>
            <option value="OWNER">Pemilik</option>
            <option value="MANAGER">Pengelola</option>
          </Select>
        </div>
      </Card>

      <Card>
        {users.loading && !users.data ? <Loading /> : null}
        {users.error ? <ErrorState message={users.error} onRetry={() => void users.reload()} /> : null}

        {users.data && filtered.length === 0 ? (
          <EmptyState
            title="Tidak ada pengguna"
            description="Tambahkan penyewa manual atau minta mereka mendaftar via WhatsApp."
          />
        ) : null}

        {filtered.length > 0 ? (
          <Table>
            <thead>
              <tr>
                <Th>Nama</Th>
                <Th>Telepon</Th>
                <Th>WhatsApp</Th>
                <Th>Email</Th>
                <Th>Peran</Th>
                <Th>Terdaftar</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((user) => (
                <Tr key={user.id}>
                  <Td className="font-medium text-slate-900">{user.name}</Td>
                  <Td className="text-slate-600">{user.phone}</Td>
                  <Td className="text-slate-600">{user.waPhone ?? '—'}</Td>
                  <Td className="text-slate-600">{user.email ?? '—'}</Td>
                  <Td>
                    <StatusBadge value={user.role} />
                  </Td>
                  <Td className="text-slate-500">{dateID(user.createdAt)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ) : null}
      </Card>

      <Modal
        open={open}
        title="Tambah pengguna"
        description="Nomor WhatsApp dipakai untuk mencocokkan pesan masuk; gunakan format 62…"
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
        <Field label="Nama lengkap">
          <Input
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            placeholder="Budi Santoso"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Telepon">
            <Input
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              placeholder="6281234567890"
            />
          </Field>
          <Field label="Nomor WhatsApp" hint="Tanpa tanda +, contoh 6281234567890">
            <Input
              value={form.waPhone}
              onChange={(event) => setForm({ ...form, waPhone: event.target.value })}
              placeholder="6281234567890"
            />
          </Field>
        </div>
        <Field label="Peran">
          <Select
            value={form.role}
            onChange={(event) => setForm({ ...form, role: event.target.value as Role })}
          >
            <option value="TENANT">Penyewa</option>
            {canCreateStaff ? <option value="MANAGER">Pengelola</option> : null}
            {canCreateStaff ? <option value="OWNER">Pemilik</option> : null}
          </Select>
        </Field>

        {isStaffRole(form.role) ? (
          <div className="grid gap-4 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4 sm:grid-cols-2">
            <Field label="Email masuk" hint="Dipakai untuk login dashboard">
              <Input
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                placeholder="nama@email.com"
              />
            </Field>
            <Field label="Kata sandi" hint="Minimal 8 karakter">
              <Input
                type="password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                placeholder="••••••••"
                autoComplete="new-password"
              />
            </Field>
          </div>
        ) : null}
      </Modal>
    </>
  )
}
