import { Request, Response, NextFunction } from 'express'
import twilio from 'twilio'

// Verifies that an incoming request to the WhatsApp webhook actually came from
// Twilio, using the X-Twilio-Signature header (HMAC-SHA1 over the full URL +
// sorted POST params, keyed with the Auth Token). Without this, anyone who
// knows a tenant's phone number could POST fake messages directly.
//
// Local dev escape hatch: set TWILIO_SIGNATURE_VALIDATION=disabled in .env
// when testing without a live Twilio account (e.g. curl'ing the webhook
// directly, or before real Twilio credentials are configured). Never disable
// this in production.
export function validateTwilioSignature(req: Request, res: Response, next: NextFunction) {
  if (process.env.TWILIO_SIGNATURE_VALIDATION === 'disabled') {
    return next()
  }

  const signature = req.headers['x-twilio-signature']
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const publicUrl = process.env.PUBLIC_URL

  if (!authToken || !publicUrl) {
    console.error('Webhook rejected: TWILIO_AUTH_TOKEN or PUBLIC_URL not configured')
    return res.status(500).send('Server misconfigured')
  }

  if (typeof signature !== 'string') {
    return res.status(403).send('Missing Twilio signature')
  }

  const url = `${publicUrl}${req.originalUrl}`
  const valid = twilio.validateRequest(authToken, signature, url, req.body)

  if (!valid) {
    console.warn('Webhook rejected: invalid Twilio signature for', url)
    return res.status(403).send('Invalid Twilio signature')
  }

  next()
}
