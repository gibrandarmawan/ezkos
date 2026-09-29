import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import dotenv from 'dotenv'
import propertiesRouter from './routes/properties'
import unitsRouter from './routes/units'
import usersRouter from './routes/users'
import leasesRouter from './routes/leases'
import paymentsRouter from './routes/payments'
import maintenanceRouter from './routes/maintenance'
import webhookRouter from './routes/webhook'
import authRouter from './routes/auth'
import { requireAuth } from './middleware/auth'


dotenv.config()

const app = express()
const PORT = process.env.PORT || 3000

app.use(cors({ origin: process.env.FRONTEND_URL, credentials: true }))
app.use(cookieParser())
app.use(express.json())
app.use(express.urlencoded({ extended: false }))  // add this line
app.use('/uploads', express.static('uploads'))

app.get('/', (req, res) => {
  res.json({ message: 'Propman API is running' })
})

app.use('/api/auth', authRouter)
app.use('/api/users', requireAuth, usersRouter)
app.use('/api/properties', requireAuth, propertiesRouter)
app.use('/api/units', requireAuth, unitsRouter)
app.use('/api/leases', requireAuth, leasesRouter)
app.use('/api/payments', requireAuth, paymentsRouter)
app.use('/api/maintenance', requireAuth, maintenanceRouter)
app.use('/webhook/whatsapp', webhookRouter)

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})

export default app