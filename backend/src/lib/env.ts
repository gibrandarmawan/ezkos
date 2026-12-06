import dotenv from 'dotenv'
import path from 'path'

// Loaded before any other module so env-dependent singletons (Twilio, Prisma,
// Cloudinary) see the values at import time.
//
// backend/.env holds local-only settings (Twilio, JWT, etc.). `neon init`
// writes the linked Neon branch's connection strings to the repo-root .env, so
// load that afterwards and let it win for the variables it defines (notably
// DATABASE_URL). On Render the root file does not exist and the platform env
// variables are used as-is.
dotenv.config({ quiet: true })
dotenv.config({
  path: path.resolve(process.cwd(), '..', '.env'),
  override: true,
  quiet: true
})
