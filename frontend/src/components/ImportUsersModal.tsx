import { useState } from 'react'
import { read, utils } from 'xlsx'
import { api } from '../lib/api'
import type { Role } from '../types'
import { Modal } from './Modal'
import { Button } from './Form'
import { ErrorBanner } from './Feedback'

const ROLES: Role[] = ['OWNER', 'MANAGER', 'TENANT']

interface ParsedRow {
  row: number
  name: string
  phone: string
  waPhone: string
  role: string
  error: string | null
}

function normalizeRole(value: string): Role | null {
  const upper = value.trim().toUpperCase()
  return (ROLES as string[]).includes(upper) ? (upper as Role) : null
}

function pick(record: Record<string, unknown>, keys: string[]): string {
  for (const key of Object.keys(record)) {
    if (keys.includes(key.trim().toLowerCase())) {
      return String(record[key] ?? '').trim()
    }
  }
  return ''
}

function parseRows(records: Record<string, unknown>[]): ParsedRow[] {
  return records.map((record, i) => {
    const name = pick(record, ['name'])
    const phone = pick(record, ['phone', 'phone number'])
    const waPhone = pick(record, ['waphone', 'whatsapp', 'wa phone', 'whatsapp number'])
    const roleRaw = pick(record, ['role']) || 'TENANT'
    const role = normalizeRole(roleRaw)

    let error: string | null = null
    if (!name || !phone) error = 'Name and phone are required'
    else if (!role) error = `Invalid role: ${roleRaw}`

    return { row: i + 2, name, phone, waPhone, role: role ?? roleRaw, error }
  })
}

export function ImportUsersModal({
  onClose,
  onImported,
}: {
  onClose: () => void
  onImported: () => void
}) {
  const [rows, setRows] = useState<ParsedRow[] | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<{ createdCount: number; failed: { row: number; error: string }[] } | null>(
    null,
  )

  async function handleFile(file: File) {
    setFileError(null)
    setResult(null)
    try {
      const buffer = await file.arrayBuffer()
      const workbook = read(buffer)
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      const records = utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' })
      if (records.length === 0) {
        setFileError('No rows found in the first sheet.')
        setRows(null)
        return
      }
      setRows(parseRows(records))
    } catch {
      setFileError('Could not read this file. Make sure it is a valid .xlsx or .csv file.')
      setRows(null)
    }
  }

  async function handleImport() {
    if (!rows) return
    const validRows = rows.filter((r) => !r.error)
    setSubmitting(true)
    try {
      const res = await api.users.bulkCreate(
        validRows.map((r) => ({
          name: r.name,
          phone: r.phone,
          waPhone: r.waPhone || null,
          role: r.role as Role,
        })),
      )
      setResult({ createdCount: res.created.length, failed: res.failed })
      if (res.created.length > 0) onImported()
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Import failed')
    } finally {
      setSubmitting(false)
    }
  }

  const validCount = rows?.filter((r) => !r.error).length ?? 0
  const invalidCount = (rows?.length ?? 0) - validCount

  return (
    <Modal title="Import users from Excel" onClose={onClose} maxWidthClassName="max-w-3xl">
      <div className="space-y-4">
        <p className="text-sm text-[var(--color-text-muted)]">
          Upload an .xlsx or .csv file with columns: <strong>name</strong>, <strong>phone</strong>,{' '}
          <strong>waPhone</strong> (optional), <strong>role</strong> (OWNER / MANAGER / TENANT, defaults to TENANT).
        </p>

        <input
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) handleFile(file)
          }}
          className="block w-full text-sm text-[var(--color-text)] file:mr-3 file:rounded-md file:border-0 file:bg-[var(--color-brand)] file:px-3 file:py-2 file:text-sm file:font-medium file:text-white"
        />

        {fileError && <ErrorBanner message={fileError} />}

        {rows && !result && (
          <>
            <div className="max-h-72 overflow-auto rounded-lg border border-[var(--color-border)]">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 border-b border-[var(--color-border)] bg-[var(--color-surface)] text-xs text-[var(--color-text-muted)]">
                  <tr>
                    <th className="px-3 py-2 font-medium">Row</th>
                    <th className="px-3 py-2 font-medium">Name</th>
                    <th className="px-3 py-2 font-medium">Phone</th>
                    <th className="px-3 py-2 font-medium">WhatsApp</th>
                    <th className="px-3 py-2 font-medium">Role</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {rows.map((r) => (
                    <tr key={r.row} className={r.error ? 'bg-red-500/5' : undefined}>
                      <td className="px-3 py-2 text-[var(--color-text-muted)]">{r.row}</td>
                      <td className="px-3 py-2">{r.name || '—'}</td>
                      <td className="px-3 py-2">{r.phone || '—'}</td>
                      <td className="px-3 py-2">{r.waPhone || '—'}</td>
                      <td className="px-3 py-2">{r.role || '—'}</td>
                      <td className="px-3 py-2">
                        {r.error ? (
                          <span className="text-red-500">{r.error}</span>
                        ) : (
                          <span className="text-green-600">Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">
              {validCount} ready to import{invalidCount > 0 ? `, ${invalidCount} will be skipped` : ''}.
            </p>
          </>
        )}

        {result && (
          <div className="space-y-2 text-sm">
            <p className="font-medium text-[var(--color-text)]">
              Imported {result.createdCount} user{result.createdCount === 1 ? '' : 's'}.
            </p>
            {result.failed.length > 0 && (
              <div className="rounded-md border border-red-500/30 bg-red-500/5 p-3">
                <p className="mb-1 font-medium text-red-500">{result.failed.length} row(s) failed:</p>
                <ul className="list-inside list-disc text-[var(--color-text-muted)]">
                  {result.failed.map((f) => (
                    <li key={f.row}>
                      Row {f.row}: {f.error}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            {result ? 'Close' : 'Cancel'}
          </Button>
          {rows && !result && (
            <Button type="button" onClick={handleImport} disabled={submitting || validCount === 0}>
              {submitting ? 'Importing…' : `Import ${validCount} user${validCount === 1 ? '' : 's'}`}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
