import './lib/env'
import express from 'express'
import cors from 'cors'
import { UPLOAD_ROOT } from './lib/storage'
import authRouter from './routes/auth'
import propertiesRouter from './routes/properties'
import unitsRouter from './routes/units'
import usersRouter from './routes/users'
import leasesRouter from './routes/leases'
import paymentsRouter from './routes/payments'
import maintenanceRouter from './routes/maintenance'
import notificationsRouter from './routes/notifications'
import reportsRouter from './routes/reports'
import webhookRouter from './routes/webhook'
import { startReminderJobs } from './jobs/reminders'
import { requireAuth } from './middleware/auth'

const app = express()
const PORT = process.env.PORT || 3000

if (!process.env.JWT_SECRET) {
  const message =
    'JWT_SECRET is not set — dashboard login will fail. Add it to backend/.env (see .env.example).'
  if (process.env.NODE_ENV === 'production') {
    console.error(message)
    process.exit(1)
  }
  console.warn(message)
}

app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true
  })
)
app.use(express.json())
app.use(express.urlencoded({ extended: false }))

// Payment proofs and other WhatsApp media saved by lib/storage.ts.
app.use('/uploads', express.static(UPLOAD_ROOT))

app.get('/', (req, res) => {
  res.json({ message: 'EZKos API is running' })
})

// Login/me are public (the JWT is the credential); everything else under /api
// requires a staff session. The Twilio webhook stays open — it is authenticated
// by Twilio's request signature on their side of the integration.
app.use('/api/auth', authRouter)
app.use('/api', requireAuth)

app.use('/api/users', usersRouter)
app.use('/api/properties', propertiesRouter)
app.use('/api/units', unitsRouter)
app.use('/api/leases', leasesRouter)
app.use('/api/payments', paymentsRouter)
app.use('/api/maintenance', maintenanceRouter)
app.use('/api/notifications', notificationsRouter)
app.use('/api/reports', reportsRouter)
app.use('/webhook/whatsapp', webhookRouter)

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
  startReminderJobs()
})

export default app
