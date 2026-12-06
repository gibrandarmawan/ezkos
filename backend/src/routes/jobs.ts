/**
 * Scheduler endpoints for the scheduled GitHub Actions workflow. The in-process
 * node-cron jobs are disabled on Render (DISABLE_CRON=1) because free instances
 * sleep; these endpoints are called by two scheduled HTTP jobs instead.
 */
import { Router, type Request, type Response, type NextFunction } from 'express'
import { scheduleRentReminders } from '../jobs/reminders'
import { flushDueNotifications } from '../lib/notifications'

const router = Router()

function requireCronSecret(req: Request, res: Response, next: NextFunction) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    res.status(503).json({ error: 'CRON_SECRET is not configured' })
    return
  }
  if (req.header('x-cron-secret') !== secret) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }
  next()
}

router.use(requireCronSecret)

// Once a day: create upcoming bills and queue rent reminders.
router.post('/reminders', async (_req, res) => {
  try {
    const reminders = await scheduleRentReminders()
    const dispatch = await flushDueNotifications()
    res.json({ reminders, dispatch })
  } catch (error) {
    console.error('Scheduled reminder run failed:', error)
    res.status(500).json({ error: 'Failed to run reminders' })
  }
})

// Every minute: send notifications whose scheduledAt has passed.
router.post('/flush', async (_req, res) => {
  try {
    res.json(await flushDueNotifications())
  } catch (error) {
    console.error('Scheduled notification flush failed:', error)
    res.status(500).json({ error: 'Failed to flush notifications' })
  }
})

export default router
