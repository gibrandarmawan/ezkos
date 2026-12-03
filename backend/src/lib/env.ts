import dotenv from 'dotenv'

// Loaded before any other module so env-dependent singletons (Twilio, Prisma)
// see the values from backend/.env at import time.
dotenv.config({ quiet: true })
