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
import jobsRouter from './routes/jobs'
import { requireAuth } from './middleware/auth'

const app = express()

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

// Local-disk uploads are a dev convenience; the hosted API uses Cloudinary
// (see lib/storage.ts) because its filesystem is ephemeral.
if (!process.env.CLOUDINARY_URL) {
  app.use('/uploads', express.static(UPLOAD_ROOT))
}

app.get('/', (_req, res) => {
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

// Called by scheduled GitHub Actions with an X-Cron-Secret header (no JWT).
app.use('/jobs', jobsRouter)

export default app
