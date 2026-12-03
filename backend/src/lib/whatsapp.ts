import twilio from 'twilio'
import prisma from './prisma'

const TWILIO_WA_NUMBER = process.env.TWILIO_WHATSAPP_NUMBER!

const client = twilio(
  process.env.TWILIO_ACCOUNT_SID!,
  process.env.TWILIO_AUTH_TOKEN!
)

/**
 * Twilio sends `whatsapp:+6281234567890`; we store `6281234567890`
 * everywhere (no `whatsapp:` prefix, no `+`).
 */
export function normalizePhone(raw?: string | null): string {
  if (!raw) return ''
  return raw.replace(/^whatsapp:/i, '').replace(/^\+/, '').trim()
}

/**
 * Send a WhatsApp message outside of a webhook reply (reminders, status
 * updates) and log it to WaMessage. Throws if Twilio rejects the message.
 */
export async function sendWhatsApp(
  to: string,
  body: string,
  options: { userId?: string; intent?: string | null } = {}
) {
  const phone = normalizePhone(to)
  if (!phone) throw new Error('Cannot send WhatsApp message: empty phone number')

  const message = await client.messages.create({
    from: TWILIO_WA_NUMBER,
    to: `whatsapp:+${phone}`,
    body
  })

  if (options.userId) {
    try {
      await prisma.waMessage.create({
        data: {
          userId: options.userId,
          direction: 'OUT',
          content: body,
          intent: options.intent ?? null
        }
      })
    } catch (error) {
      // Logging must never break message delivery.
      console.error('Failed to log outgoing WaMessage:', error)
    }
  }

  return message
}
