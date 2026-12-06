import './lib/env'
import app from './app'
import { toFetchHandler } from './lib/fetch-adapter'

// Neon Functions calls this handler with a web Request. The in-process cron is
// not started here; GitHub Actions drives /jobs/* through the public URL.
const handler = { fetch: toFetchHandler(app) }

export default handler
