import { Router, Request, Response } from 'express'
import twilio from 'twilio'
import prisma from '../lib/prisma'
import { validateTwilioSignature } from '../middleware/twilioSignature'
import { downloadTwilioMedia } from '../lib/downloadTwilioMedia'

const router = Router()

const client = twilio(
  process.env.TWILIO_ACCOUNT_SID!,
  process.env.TWILIO_AUTH_TOKEN!
)

const TWILIO_WA_NUMBER = process.env.TWILIO_WHATSAPP_NUMBER!

async function sendMessage(to: string, message: string) {
  await client.messages.create({
    from: TWILIO_WA_NUMBER,
    to: `whatsapp:${to}`,
    body: message
  })
}

function detectIntent(message: string): string {
  const msg = message.toLowerCase().trim()
  if (msg.includes('bayar') || msg.includes('payment') || msg.includes('transfer')) return 'payment_proof'
  if (msg.includes('rusak') || msg.includes('bocor') || msg.includes('ac') || msg.includes('maintenance') || msg.includes('kerusakan')) return 'maintenance'
  if (msg === '1') return 'payment_proof'
  if (msg === '2') return 'maintenance'
  if (msg === '3') return 'help'
  return 'unknown'
}

const MENU = `Halo! Silakan pilih:

1. Kirim bukti pembayaran
2. Laporkan kerusakan
3. Bantuan`

router.post('/', validateTwilioSignature, async (req: Request, res: Response) => {
  const twiml = new twilio.twiml.MessagingResponse()

  try {
    const from = req.body.From?.replace('whatsapp:', '').replace('+', '')
    const body = req.body.Body || ''
    const mediaUrl = req.body.MediaUrl0 || null
    const mediaContentType = req.body.MediaContentType0 || undefined
    const numMedia = parseInt(req.body.NumMedia || '0')

    // Find user by WA phone
    const user = await prisma.user.findFirst({
      where: { waPhone: from }
    })

    if (!user) {
      twiml.message('Nomor Anda belum terdaftar. Hubungi pengelola.')
      res.type('text/xml').send(twiml.toString())
      return
    }

    // Log incoming message
    await prisma.waMessage.create({
      data: {
        userId: user.id,
        direction: 'IN',
        content: body,
        mediaUrl,
        intent: detectIntent(body)
      }
    })

    const intent = numMedia > 0 ? 'payment_proof' : detectIntent(body)

    // Handle payment proof
    if (intent === 'payment_proof') {
      if (numMedia > 0) {
        // Find active lease
        const lease = await prisma.lease.findFirst({
          where: { tenantId: user.id, status: 'ACTIVE' }
        })

        if (!lease) {
          twiml.message('Tidak ditemukan sewa aktif untuk akun Anda.')
          res.type('text/xml').send(twiml.toString())
          return
        }

        // Find pending payment
        const payment = await prisma.payment.findFirst({
          where: { leaseId: lease.id, status: 'PENDING' },
          orderBy: { dueDate: 'asc' }
        })

        if (!payment) {
          twiml.message('Tidak ada tagihan yang perlu dibayar saat ini.')
          res.type('text/xml').send(twiml.toString())
          return
        }

        // Re-host the proof photo ourselves — Twilio's media URL requires our
        // Twilio credentials to fetch and isn't guaranteed to stay valid, so
        // the dashboard couldn't otherwise display it.
        let proofUrl = mediaUrl
        try {
          proofUrl = await downloadTwilioMedia(mediaUrl, mediaContentType)
        } catch (mediaError) {
          console.error('Failed to re-host payment proof, falling back to Twilio URL:', mediaError)
        }

        // Update payment with proof
        await prisma.payment.update({
          where: { id: payment.id },
          data: { proofUrl, status: 'PENDING' }
        })

        twiml.message('Bukti pembayaran diterima! Kami akan verifikasi segera.')
      } else {
        twiml.message('Silakan kirim foto bukti transfer Anda.')
      }
    }

    // Handle maintenance request
    else if (intent === 'maintenance') {
      // Find active lease to get unit
      const lease = await prisma.lease.findFirst({
        where: { tenantId: user.id, status: 'ACTIVE' },
        include: { unit: true }
      })

      if (!lease) {
        twiml.message('Tidak ditemukan sewa aktif untuk akun Anda.')
        res.type('text/xml').send(twiml.toString())
        return
      }

      await prisma.maintenanceRequest.create({
        data: {
          unitId: lease.unitId,
          tenantId: user.id,
          category: 'General',
          description: body,
          priority: 'MEDIUM'
        }
      })

      twiml.message('Laporan kerusakan diterima! Tim kami akan segera menindaklanjuti.')
    }

    // Handle help
    else if (intent === 'help') {
      twiml.message('Untuk bantuan hubungi pengelola di 081234567890.')
    }

    // Unknown — send menu
    else {
      twiml.message(MENU)
    }

    // Log outgoing message
    await prisma.waMessage.create({
      data: {
        userId: user.id,
        direction: 'OUT',
        content: twiml.toString(),
        intent
      }
    })

    res.type('text/xml').send(twiml.toString())

  } catch (error) {
    console.error('Webhook error:', error)
    twiml.message('Terjadi kesalahan. Silakan coba lagi.')
    res.type('text/xml').send(twiml.toString())
  }
})

export default router