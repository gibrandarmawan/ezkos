import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import propertiesRouter from './routes/properties'
import unitsRouter from './routes/units'
import usersRouter from './routes/users'
import leasesRouter from './routes/leases'
import paymentsRouter from './routes/payments'
import maintenanceRouter from './routes/maintenance'
import webhookRouter from './routes/webhook'


dotenv.config()

const app = express()
const PORT = process.env.PORT || 3000

app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: false }))  // add this line

app.get('/', (req, res) => {
  res.json({ message: 'Propman API is running' })
})

app.use('/api/users', usersRouter)
app.use('/api/properties', propertiesRouter)
app.use('/api/units', unitsRouter)
app.use('/api/leases', leasesRouter)
app.use('/api/payments', paymentsRouter)
app.use('/api/maintenance', maintenanceRouter)
app.use('/webhook/whatsapp', webhookRouter)

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})

export default app