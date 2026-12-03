const currency = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0
})

export function rupiah(amount: number | null | undefined): string {
  return currency.format(Number(amount ?? 0))
}

export function dateID(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
}

export function dateTimeID(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return new Date(value).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

/** Positive = due in the future, negative = overdue. */
export function daysFromNow(value: string | Date): number {
  const start = new Date()
  const target = new Date(value)
  start.setHours(0, 0, 0, 0)
  target.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - start.getTime()) / 86_400_000)
}

export function dueLabel(value: string): string {
  const days = daysFromNow(value)
  if (days === 0) return 'Jatuh tempo hari ini'
  if (days > 0) return `${days} hari lagi`
  return `Terlambat ${Math.abs(days)} hari`
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function monthName(): string {
  return new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
}

export function shortId(id: string): string {
  return id.slice(0, 8)
}
