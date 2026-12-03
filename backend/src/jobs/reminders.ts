/**
 * Rent reminder scheduler (roadmap priority #1).
 *
 * - Daily at 08:00 (Asia/Jakarta) `scheduleRentReminders` looks at active
 *   leases, makes sure the upcoming month has a PENDING Payment row, and
 *   queues a WhatsApp reminder in the Notification table when the due date
 *   is within REMINDER_DAYS_BEFORE days (or already overdue).
 * - Every minute `flushDueNotifications` sends anything that is due.
 *
 * Reminders are keyed by payment id (`rent_due:<id>` / `rent_overdue:<id>`)
 * so each bill is reminded at most once, regardless of how often the job runs.
 */
import cron from 'node-cron'
import prisma from '../lib/prisma'
import { enqueueNotification, flushDueNotifications } from '../lib/notifications'
import { formatDate, formatRupiah } from '../lib/reports'

const TIMEZONE = process.env.CRON_TZ || 'Asia/Jakarta'
const REMINDER_DAYS_BEFORE = Number(process.env.REMINDER_DAYS_BEFORE || 3)
const DUE_CHECK_HOUR = process.env.REMINDER_CRON || '0 8 * * *'

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000)
}

/**
 * The rent due date for the first billing month on/after `from`, keeping the
 * lease start day-of-month (clamped to the last day of shorter months).
 */
export function nextRentDueDate(startDate: Date, from: Date = new Date()): Date {
  const day = startDate.getDate()
  const reference = startOfDay(from)

  let offset = 0
  let due = dueDateForMonth(startDate, offset)
  while (due < reference) {
    offset++
    due = dueDateForMonth(startDate, offset)
  }
  return due
}

function dueDateForMonth(startDate: Date, monthOffset: number): Date {
  const year = startDate.getFullYear()
  const month = startDate.getMonth() + monthOffset
  const lastDay = new Date(year, month + 1, 0).getDate()
  return new Date(year, month, Math.min(startDate.getDate(), lastDay))
}

export interface ReminderResult {
  checkedLeases: number
  createdPayments: number
  queuedReminders: number
}

export async function scheduleRentReminders(
  reference: Date = new Date()
): Promise<ReminderResult> {
  const leases = await prisma.lease.findMany({
    where: { status: 'ACTIVE', tenant: { waPhone: { not: null } } },
    include: {
      tenant: { select: { name: true, waPhone: true } },
      unit: { include: { property: { select: { name: true } } } }
    }
  })

  let createdPayments = 0
  let queuedReminders = 0

  for (const lease of leases) {
    // Prefer an existing unpaid bill; otherwise bill the upcoming month.
    let payment = await prisma.payment.findFirst({
      where: { leaseId: lease.id, status: 'PENDING' },
      orderBy: { dueDate: 'asc' }
    })

    if (!payment) {
      const dueDate = nextRentDueDate(lease.startDate, reference)
      if (daysBetween(reference, dueDate) > REMINDER_DAYS_BEFORE) continue

      payment = await prisma.payment.create({
        data: {
          leaseId: lease.id,
          tenantId: lease.tenantId,
          amount: lease.monthlyRent,
          dueDate,
          status: 'PENDING'
        }
      })
      createdPayments++
    }

    const daysLeft = daysBetween(reference, payment.dueDate)
    const isOverdue = daysLeft < 0
    if (!isOverdue && daysLeft > REMINDER_DAYS_BEFORE) continue

    const type = `${isOverdue ? 'rent_overdue' : 'rent_due'}:${payment.id}`
    const alreadyQueued = await prisma.notification.findFirst({
      where: { userId: lease.tenantId, type }
    })
    if (alreadyQueued) continue

    const unit = `${lease.unit.property.name} ${lease.unit.unitNumber}`
    const message = isOverdue
      ? [
          `Halo ${lease.tenant.name}, sewa ${unit} sebesar ${formatRupiah(payment.amount)} ` +
            `sudah jatuh tempo pada ${formatDate(payment.dueDate)} (${Math.abs(daysLeft)} hari lalu).`,
          '',
          'Mohon segera kirim bukti pembayaran melalui WhatsApp ini.'
        ].join('\n')
      : [
          `Halo ${lease.tenant.name}, pengingat sewa ${unit} sebesar ${formatRupiah(payment.amount)} ` +
            `jatuh tempo ${formatDate(payment.dueDate)} (${daysLeft} hari lagi).`,
          '',
          'Kirim foto bukti transfer melalui WhatsApp ini setelah membayar. Terima kasih!'
        ].join('\n')

    await enqueueNotification(lease.tenantId, type, message, new Date(), { dedupe: false })
    queuedReminders++
  }

  return { checkedLeases: leases.length, createdPayments, queuedReminders }
}

export function startReminderJobs() {
  if (process.env.DISABLE_CRON === '1') {
    console.log('Reminder cron disabled (DISABLE_CRON=1)')
    return
  }

  cron.schedule(
    DUE_CHECK_HOUR,
    () => {
      scheduleRentReminders()
        .then((result) =>
          console.log(
            `Rent reminders: ${result.queuedReminders} queued, ` +
              `${result.createdPayments} bills created (${result.checkedLeases} leases checked)`
          )
        )
        .catch((error) => console.error('Rent reminder job failed:', error))
    },
    { timezone: TIMEZONE, name: 'rent-reminders', noOverlap: true }
  )

  cron.schedule(
    '* * * * *',
    () => {
      flushDueNotifications()
        .then((result) => {
          if (result.processed > 0) {
            console.log(
              `Notifications: ${result.sent} sent, ${result.failed} failed`
            )
          }
        })
        .catch((error) => console.error('Notification dispatcher failed:', error))
    },
    { timezone: TIMEZONE, name: 'notification-dispatcher', noOverlap: true }
  )

  // Send anything queued while the server was down.
  flushDueNotifications().catch((error) =>
    console.error('Initial notification flush failed:', error)
  )

  console.log(`Reminder cron started (${TIMEZONE}, ${DUE_CHECK_HOUR})`)
}
