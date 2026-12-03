import { Router } from 'express'
import prisma from '../lib/prisma'
import { flushDueNotifications } from '../lib/notifications'
import { scheduleRentReminders } from '../jobs/reminders'
import { ownerScope } from '../lib/access'
import { requireManager } from '../middleware/auth'

const router = Router()

// List notifications (most recent first). Owners only see messages sent to
// tenants who rent one of their properties.
router.get('/', async (req, res) => {
  try {
    const scope = ownerScope(req.user!)
    const notifications = await prisma.notification.findMany({
      where: scope
        ? { user: { leases: { some: { unit: { property: scope } } } } }
        : {},
      include: { user: { select: { id: true, name: true, role: true } } },
      orderBy: { scheduledAt: 'desc' },
      take: 200
    })
    res.json(notifications)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch notifications' })
  }
})

// Manually run the reminder job + dispatcher (useful in dev and for ops).
// Manager-only: the job sends WhatsApp messages for every property.
router.post('/run-reminders', requireManager, async (req, res) => {
  try {
    const reminders = await scheduleRentReminders()
    const dispatch = await flushDueNotifications()
    res.json({ reminders, dispatch })
  } catch (error) {
    console.error('Manual reminder run failed:', error)
    res.status(500).json({ error: 'Failed to run reminders' })
  }
})

export default router
