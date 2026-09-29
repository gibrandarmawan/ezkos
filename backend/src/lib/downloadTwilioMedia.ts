import { randomUUID } from 'crypto'
import { mkdir, writeFile } from 'fs/promises'
import path from 'path'

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads', 'payment-proofs')

const EXTENSION_BY_CONTENT_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

// Twilio's MediaUrl0 requires the Account SID / Auth Token as Basic Auth to
// fetch, and isn't guaranteed to stay reachable indefinitely. We download the
// bytes once, right when the message arrives, and re-host them ourselves so
// the dashboard can display payment proof photos without needing Twilio
// credentials or depending on Twilio's media retention.
export async function downloadTwilioMedia(mediaUrl: string, contentType: string | undefined): Promise<string> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const publicUrl = process.env.PUBLIC_URL
  if (!accountSid || !authToken || !publicUrl) {
    throw new Error('TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and PUBLIC_URL must be configured')
  }

  const res = await fetch(mediaUrl, {
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64'),
    },
  })
  if (!res.ok) {
    throw new Error(`Failed to download media from Twilio: ${res.status} ${res.statusText}`)
  }

  const extension = EXTENSION_BY_CONTENT_TYPE[contentType ?? ''] ?? 'bin'
  const filename = `${randomUUID()}.${extension}`

  await mkdir(UPLOADS_DIR, { recursive: true })
  const buffer = Buffer.from(await res.arrayBuffer())
  await writeFile(path.join(UPLOADS_DIR, filename), buffer)

  return `${publicUrl}/uploads/payment-proofs/${filename}`
}
