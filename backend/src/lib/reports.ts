/**
 * Read models behind the owner WhatsApp chatbot: monthly revenue, vacant
 * units and tenants who have not paid. All queries are scoped to the owner's
 * properties when an ownerId is supplied (managers see everything).
 */
import prisma from './prisma'

export interface MonthlyReport {
  monthLabel: string
  revenue: number
  expected: number
  outstanding: number
  totalUnits: number
  occupied: number
  vacant: number
  underMaintenance: number
  occupancyRate: number
}

export interface VacantUnit {
  unitNumber: string
  propertyName: string
  rentAmount: number
}

export interface UnpaidTenant {
  tenantName: string
  phone: string
  unitNumber: string
  propertyName: string
  amount: number
  dueDate: Date
  daysOverdue: number
}

export function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
}

function monthRange(reference = new Date()) {
  const start = new Date(reference.getFullYear(), reference.getMonth(), 1)
  const end = new Date(reference.getFullYear(), reference.getMonth() + 1, 1)
  return { start, end }
}

function dayCount(from: Date, to: Date): number {
  const ms = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime() -
    new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime()
  return Math.max(0, Math.round(ms / 86_400_000))
}

function propertyScope(ownerId?: string) {
  return ownerId ? { ownerId } : undefined
}

export async function getMonthlyReport(
  ownerId?: string,
  reference = new Date()
): Promise<MonthlyReport> {
  const { start, end } = monthRange(reference)
  const scope = propertyScope(ownerId)

  const [units, verified, outstanding, activeLeases] = await Promise.all([
    prisma.unit.findMany({
      where: { property: scope },
      select: { status: true }
    }),
    prisma.payment.aggregate({
      where: {
        status: 'VERIFIED',
        paidAt: { gte: start, lt: end },
        lease: { unit: { property: scope } }
      },
      _sum: { amount: true }
    }),
    prisma.payment.aggregate({
      where: {
        status: 'PENDING',
        dueDate: { lt: new Date() },
        lease: { unit: { property: scope } }
      },
      _sum: { amount: true }
    }),
    prisma.lease.findMany({
      where: { status: 'ACTIVE', unit: { property: scope } },
      select: { monthlyRent: true }
    })
  ])

  const totalUnits = units.length
  const occupied = units.filter((unit) => unit.status === 'OCCUPIED').length
  const vacant = units.filter((unit) => unit.status === 'VACANT').length
  const underMaintenance = units.filter((unit) => unit.status === 'UNDER_MAINTENANCE').length

  return {
    monthLabel: reference.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }),
    revenue: verified._sum.amount || 0,
    expected: activeLeases.reduce((total, lease) => total + lease.monthlyRent, 0),
    outstanding: outstanding._sum.amount || 0,
    totalUnits,
    occupied,
    vacant,
    underMaintenance,
    occupancyRate: totalUnits === 0 ? 0 : Math.round((occupied / totalUnits) * 100)
  }
}

export async function getVacantUnits(ownerId?: string): Promise<VacantUnit[]> {
  const units = await prisma.unit.findMany({
    where: { status: 'VACANT', property: propertyScope(ownerId) },
    include: { property: { select: { name: true } } },
    orderBy: [{ property: { name: 'asc' } }, { unitNumber: 'asc' }]
  })

  return units.map((unit) => ({
    unitNumber: unit.unitNumber,
    propertyName: unit.property.name,
    rentAmount: unit.rentAmount
  }))
}

export async function getUnpaidTenants(ownerId?: string): Promise<UnpaidTenant[]> {
  const now = new Date()
  const payments = await prisma.payment.findMany({
    where: {
      status: 'PENDING',
      dueDate: { lte: now },
      lease: { status: 'ACTIVE', unit: { property: propertyScope(ownerId) } }
    },
    include: {
      tenant: { select: { name: true, phone: true } },
      lease: { include: { unit: { include: { property: { select: { name: true } } } } } }
    },
    orderBy: { dueDate: 'asc' }
  })

  const byTenant = new Map<string, UnpaidTenant>()

  for (const payment of payments) {
    const existing = byTenant.get(payment.tenantId)
    if (existing) {
      existing.amount += payment.amount
      if (payment.dueDate < existing.dueDate) {
        existing.dueDate = payment.dueDate
        existing.daysOverdue = dayCount(payment.dueDate, now)
        existing.unitNumber = payment.lease.unit.unitNumber
        existing.propertyName = payment.lease.unit.property.name
      }
      continue
    }

    byTenant.set(payment.tenantId, {
      tenantName: payment.tenant.name,
      phone: payment.tenant.phone,
      unitNumber: payment.lease.unit.unitNumber,
      propertyName: payment.lease.unit.property.name,
      amount: payment.amount,
      dueDate: payment.dueDate,
      daysOverdue: dayCount(payment.dueDate, now)
    })
  }

  return [...byTenant.values()].sort((a, b) => b.daysOverdue - a.daysOverdue)
}

export function formatMonthlyReport(report: MonthlyReport): string {
  return [
    `📊 Laporan ${report.monthLabel}`,
    '',
    `Pendapatan diterima: ${formatRupiah(report.revenue)}`,
    `Target sewa aktif: ${formatRupiah(report.expected)}`,
    `Tunggakan: ${formatRupiah(report.outstanding)}`,
    '',
    `Unit: ${report.totalUnits} total`,
    `• Terisi: ${report.occupied}`,
    `• Kosong: ${report.vacant}`,
    `• Perbaikan: ${report.underMaintenance}`,
    `Tingkat hunian: ${report.occupancyRate}%`
  ].join('\n')
}

export function formatVacantUnits(units: VacantUnit[]): string {
  if (units.length === 0) return 'Tidak ada unit kosong saat ini. Semua unit terisi. 🎉'

  const lines = [`🏠 Unit kosong (${units.length}):`, '']
  for (const unit of units) {
    lines.push(`• ${unit.propertyName} — ${unit.unitNumber} (${formatRupiah(unit.rentAmount)}/bulan)`)
  }
  return lines.join('\n')
}

export function formatUnpaidTenants(tenants: UnpaidTenant[]): string {
  if (tenants.length === 0) return 'Tidak ada tunggakan. Semua penyewa sudah membayar. ✅'

  const lines = [`⚠️ Penyewa belum bayar (${tenants.length}):`, '']
  for (const tenant of tenants) {
    lines.push(
      `• ${tenant.tenantName} — ${tenant.propertyName} ${tenant.unitNumber}`,
      `  ${formatRupiah(tenant.amount)}, jatuh tempo ${formatDate(tenant.dueDate)} (${tenant.daysOverdue} hari)`
    )
  }
  return lines.join('\n')
}
