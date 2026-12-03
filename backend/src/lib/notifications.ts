/**
 * Notification queue. Anything that should reach a user asynchronously goes
 * through the Notification table first (so failed sends are visible and can
 * be retried); `flushDueNotifications` is the worker that calls Twilio.
 */
import prisma from './prisma'
import { sendWhatsApp } from './whatsapp'

export interface EnqueueOptions {
  /** Overrides the default one-per-type-per-day dedupe window. */
  dedupe?: boolean
}

/**
 * Queue a WhatsApp message for a user. By default a notification of the same
 * type is not queued twice within 24 hours, so cron jobs can run safely on a
 * schedule without spamming tenants.
 */
export async function enqueueNotification(
  userId: string,
  type: string,
  message: string,
  scheduledAt: Date = new Date(),
  options: EnqueueOptions = {}
) {
  if (options.dedupe !== false) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const existing = await prisma.notification.findFirst({
      where: { userId, type, scheduledAt: { gte: since } }
    })
    if (existing) return existing
  }

  return prisma.notification.create({
    data: { userId, type, message, scheduledAt, status: 'SCHEDULED' }
  })
}

/** Send every SCHEDULED notification whose time has come. */
export async function flushDueNotifications(limit = 50) {
  const due = await prisma.notification.findMany({
    where: { status: 'SCHEDULED', scheduledAt: { lte: new Date() } },
    include: { user: { select: { waPhone: true } } },
    orderBy: { scheduledAt: 'asc' },
    take: limit
  })

  let sent = 0
  let failed = 0

  for (const notification of due) {
    try {
      if (!notification.user.waPhone) {
        throw new Error('User has no WhatsApp number')
      }

      await sendWhatsApp(notification.user.waPhone, notification.message, {
        userId: notification.userId,
        intent: notification.type
      })

      await prisma.notification.update({
        where: { id: notification.id },
        data: { status: 'SENT', sentAt: new Date() }
      })
      sent++
    } catch (error) {
      console.error(`Notification ${notification.id} failed:`, error)
      await prisma.notification.update({
        where: { id: notification.id },
        data: { status: 'FAILED' }
      })
      failed++
    }
  }

  return { processed: due.length, sent, failed }
}

/** Queue and dispatch in the background — used by request handlers. */
export function notifyUser(
  userId: string,
  type: string,
  message: string,
  options: EnqueueOptions = {}
) {
  enqueueNotification(userId, type, message, new Date(), options)
    .then(() => flushDueNotifications())
    .catch((error) => console.error('Failed to notify user:', error))
}

/** Notify every owner/manager (who has a WhatsApp number) about an event. */
export async function notifyStaff(type: string, message: string) {
  const staff = await prisma.user.findMany({
    where: { role: { in: ['OWNER', 'MANAGER'] }, waPhone: { not: null } },
    select: { id: true }
  })

  for (const member of staff) {
    await enqueueNotification(member.id, type, message, new Date(), {
      dedupe: false
    })
  }

  if (staff.length > 0) {
    flushDueNotifications().catch((error) =>
      console.error('Failed to dispatch staff notifications:', error)
    )
  }

  return staff.length
}
