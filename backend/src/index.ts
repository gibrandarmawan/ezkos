import './lib/env'
import app from './app'
import { startReminderJobs } from './jobs/reminders'

const PORT = process.env.PORT || 3000

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
  startReminderJobs()
})

export default app
