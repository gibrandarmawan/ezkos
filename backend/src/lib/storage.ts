/**
 * Permanent storage for WhatsApp media.
 *
 * Twilio only keeps media for a short time and the URLs require basic auth,
 * so incoming payment proofs must be copied somewhere we control.
 *
 * - With CLOUDINARY_URL set, files go to Cloudinary and the returned URL is
 *   absolute. This is what the hosted API uses: its filesystem is ephemeral.
 * - Otherwise files stay on local disk, served by Express at /uploads (dev).
 */
import fs from 'fs/promises'
import path from 'path'
import { v2 as cloudinary } from 'cloudinary'

export const UPLOAD_ROOT = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(process.cwd(), 'uploads')

// `neon init` writes CLOUDINARY_NAME/KEY/SECRET to the repo-root .env;
// Render uses a single CLOUDINARY_URL. Accept either form.
const CLOUDINARY_URL =
  process.env.CLOUDINARY_URL ||
  (process.env.CLOUDINARY_NAME &&
  process.env.CLOUDINARY_KEY &&
  process.env.CLOUDINARY_SECRET
    ? `cloudinary://${process.env.CLOUDINARY_KEY}:${process.env.CLOUDINARY_SECRET}@${process.env.CLOUDINARY_NAME}`
    : undefined)

if (CLOUDINARY_URL) {
  const url = new URL(CLOUDINARY_URL)
  cloudinary.config({
    cloud_name: url.hostname,
    api_key: url.username,
    api_secret: url.password,
    secure: true
  })
}

const CONTENT_TYPE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/pdf': 'pdf'
}

export interface StoredMedia {
  /** Public URL to store on the record (absolute when on Cloudinary). */
  url: string
  /** Path on disk, null when the file went to Cloudinary or failed. */
  filePath: string | null
}

export function publicUrl(relativePath: string): string {
  const base = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '')
  return base ? `${base}/uploads/${relativePath}` : `/uploads/${relativePath}`
}

async function uploadToCloudinary(
  buffer: Buffer,
  folder: string,
  fileName: string
): Promise<string> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: `ezkos/${folder}`, public_id: fileName, resource_type: 'auto' },
      (error, result) => {
        if (error) reject(error)
        else if (result?.secure_url) resolve(result.secure_url)
        else reject(new Error('Cloudinary upload returned no URL'))
      }
    )
    stream.end(buffer)
  })
}

/**
 * Download a Twilio media URL and persist it. Falls back to the original
 * (temporary) Twilio URL if storage fails so the payment flow never blocks.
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

    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    const buffer = Buffer.from(await response.arrayBuffer())

    if (CLOUDINARY_URL) {
      const url = await uploadToCloudinary(buffer, folder, fileName)
      return { url, filePath: null }
    }

    const relativePath = path.posix.join(folder, `${fileName}.${extension}`)
    const filePath = path.join(UPLOAD_ROOT, folder, `${fileName}.${extension}`)
    await fs.mkdir(path.dirname(filePath), { recursive: true })
    await fs.writeFile(filePath, buffer)
    return { url: publicUrl(relativePath), filePath }
  } catch (error) {
    console.error('Failed to persist WhatsApp media, keeping Twilio URL:', error)
    return { url: mediaUrl, filePath: null }
  }
}
