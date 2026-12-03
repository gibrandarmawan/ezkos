/**
 * Permanent storage for WhatsApp media.
 *
 * Twilio only keeps media for a short time and the URLs require basic auth,
 * so incoming payment proofs must be copied somewhere we control. Until
 * Cloudinary/S3 is wired up we persist to local disk (served by Express at
 * /uploads) — set UPLOAD_DIR and PUBLIC_BASE_URL to move it later.
 */
import fs from 'fs/promises'
import path from 'path'

export const UPLOAD_ROOT = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(__dirname, '..', '..', 'uploads')

const CONTENT_TYPE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/pdf': 'pdf'
}

export interface StoredMedia {
  /** Public URL to store on the record (absolute when PUBLIC_BASE_URL is set). */
  url: string
  /** Path on disk, null when the file could not be downloaded. */
  filePath: string | null
}

export function publicUrl(relativePath: string): string {
  const base = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '')
  return base ? `${base}/uploads/${relativePath}` : `/uploads/${relativePath}`
}

/**
 * Download a Twilio media URL to the uploads folder and return its public URL.
 * Falls back to the original (temporary) Twilio URL if the download fails so
 * the payment flow never blocks on storage problems.
 */
export async function storeTwilioMedia(
  mediaUrl: string,
  folder: string
): Promise<StoredMedia> {
  try {
    const sid = process.env.TWILIO_ACCOUNT_SID
    const token = process.env.TWILIO_AUTH_TOKEN
    if (!sid || !token) throw new Error('Twilio credentials are not configured')

    const response = await fetch(mediaUrl, {
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`
      }
    })

    if (!response.ok) {
      throw new Error(`Twilio media download failed: ${response.status}`)
    }

    const contentType = (response.headers.get('content-type') || '')
      .split(';')[0]
      .trim()
      .toLowerCase()
    const extension = CONTENT_TYPE_EXTENSIONS[contentType] || 'jpg'

    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`
    const relativePath = path.posix.join(folder, fileName)
    const filePath = path.join(UPLOAD_ROOT, folder, fileName)

    await fs.mkdir(path.dirname(filePath), { recursive: true })
    await fs.writeFile(filePath, Buffer.from(await response.arrayBuffer()))

    return { url: publicUrl(relativePath), filePath }
  } catch (error) {
    console.error('Failed to persist WhatsApp media, keeping Twilio URL:', error)
    return { url: mediaUrl, filePath: null }
  }
}
