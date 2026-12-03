import { Router, Request, Response } from 'express'
import twilio from 'twilio'
import type { User } from '@prisma/client'
import prisma from '../lib/prisma'
import { normalizePhone } from '../lib/whatsapp'
import { detectIntent, detectStaffIntent } from '../lib/intent'
import {
  clearConversation,
  getConversation,
  setConversation,
  type Conversation
} from '../lib/conversation'
import { storeTwilioMedia } from '../lib/storage'
import { notifyStaff } from '../lib/notifications'
import {
  formatMonthlyReport,
  formatRupiah,
  formatUnpaidTenants,
  formatVacantUnits,
  getMonthlyReport,
  getUnpaidTenants,
  getVacantUnits
} from '../lib/reports'

const router = Router()

const TENANT_MENU = `Halo! Silakan pilih:

1. Kirim bukti pembayaran
2. Laporkan kerusakan
3. Bantuan`

const STAFF_MENU = `Halo! Silakan pilih laporan:

1. Laporan bulan ini
2. Unit yang kosong
3. Penyewa yang belum bayar`

const MAINTENANCE_CATEGORY_PROMPT = `Silakan pilih kategori kerusakan:

1. AC
2. Air / Bocor
3. Listrik
4. Lainnya

Atau langsung balas dengan deskripsi kerusakannya.`

const CANCEL_HINT = '\n\nKetik *batal* untuk membatalkan.'

const CATEGORIES: Record<string, string> = {
  '1': 'AC',
  '2': 'Air / Bocor',
  '3': 'Listrik',
  '4': 'Lainnya'
}

const URGENT_WORDS = ['darurat', 'urgent', 'bahaya', 'korsleting', 'kebakaran', 'banjir']

function isStaff(user: Pick<User, 'role'>): boolean {
  return user.role === 'OWNER' || user.role === 'MANAGER'
}

function isCancel(body: string): boolean {
  return ['batal', 'cancel', '0'].includes(body.toLowerCase().trim())
}

function isUrgent(text: string): boolean {
  const lower = text.toLowerCase()
  return URGENT_WORDS.some((word) => lower.includes(word))
}

async function activeLease(userId: string) {
  return prisma.lease.findFirst({
    where: { tenantId: userId, status: 'ACTIVE' },
    include: { unit: { include: { property: true } } }
  })
}

/** Permanent-storage payment proof (priority #3). */
async function receivePaymentProof(user: User, mediaUrl: string): Promise<string> {
  const lease = await activeLease(user.id)
  if (!lease) return 'Tidak ditemukan sewa aktif untuk akun Anda.'

  const payment = await prisma.payment.findFirst({
    where: { leaseId: lease.id, status: 'PENDING' },
    orderBy: { dueDate: 'asc' }
  })
  if (!payment) return 'Tidak ada tagihan yang perlu dibayar saat ini.'

  const stored = await storeTwilioMedia(mediaUrl, 'payments')

  await prisma.payment.update({
    where: { id: payment.id },
    data: { proofUrl: stored.url }
  })

  notifyStaff(
    'payment_proof',
    `Bukti pembayaran baru dari ${user.name} (${lease.unit.property.name} ${lease.unit.unitNumber}) ` +
      `sebesar ${formatRupiah(payment.amount)}. Mohon diverifikasi.`
  )

  return 'Bukti pembayaran diterima! Kami akan verifikasi segera.'
}

async function createMaintenanceTicket(
  user: User,
  category: string,
  description: string
): Promise<string> {
  const lease = await activeLease(user.id)
  if (!lease) return 'Tidak ditemukan sewa aktif untuk akun Anda.'

  const request = await prisma.maintenanceRequest.create({
    data: {
      unitId: lease.unitId,
      tenantId: user.id,
      category,
      description,
      priority: isUrgent(`${category} ${description}`) ? 'URGENT' : 'MEDIUM'
    }
  })

  await prisma.unit.update({
    where: { id: lease.unitId },
    data: { status: 'UNDER_MAINTENANCE' }
  })

  notifyStaff(
    'maintenance_new',
    `Laporan kerusakan baru (${request.priority}) — ${lease.unit.property.name} ` +
      `${lease.unit.unitNumber}, ${category}: ${description}`
  )

  return 'Laporan kerusakan diterima! Tim kami akan segera menindaklanjuti.'
}

/** Multi-step flows (priority #4). */
async function handleConversation(
  user: User,
  conversation: Conversation,
  body: string,
  mediaUrl: string | null
): Promise<{ reply: string; intent: string }> {
  const phone = user.waPhone!

  if (conversation.state === 'payment_proof') {
    if (isCancel(body)) {
      clearConversation(phone)
      return { reply: 'Dibatalkan. Ketik apa saja untuk membuka menu.', intent: 'payment_proof' }
    }
    if (!mediaUrl) {
      return {
        reply: 'Silakan kirim *foto* bukti transfer Anda.' + CANCEL_HINT,
        intent: 'payment_proof'
      }
    }

    clearConversation(phone)
    return { reply: await receivePaymentProof(user, mediaUrl), intent: 'payment_proof' }
  }

  if (conversation.state === 'maintenance_category') {
    if (isCancel(body)) {
      clearConversation(phone)
      return { reply: 'Laporan dibatalkan.', intent: 'maintenance' }
    }

    const choice = CATEGORIES[body.trim()]
    // Not a numbered choice: treat a longer message as the description itself.
    if (!choice && body.trim().length > 20) {
      clearConversation(phone)
      return {
        reply: await createMaintenanceTicket(user, 'Lainnya', body),
        intent: 'maintenance'
      }
    }

    if (!choice) {
      return {
        reply: MAINTENANCE_CATEGORY_PROMPT + CANCEL_HINT,
        intent: 'maintenance_category'
      }
    }

    setConversation(phone, 'maintenance_description', { category: choice })
    return {
      reply: `Kategori: *${choice}*.\n\nSilakan jelaskan kerusakannya.` + CANCEL_HINT,
      intent: 'maintenance_category'
    }
  }

  // conversation.state === 'maintenance_description'
  if (isCancel(body)) {
    clearConversation(phone)
    return { reply: 'Laporan dibatalkan.', intent: 'maintenance' }
  }
  if (body.length < 3) {
    return {
      reply: 'Mohon jelaskan kerusakannya sedikit lebih detail.' + CANCEL_HINT,
      intent: 'maintenance_description'
    }
  }

  const category = conversation.data.category || 'Lainnya'
  clearConversation(phone)
  return {
    reply: await createMaintenanceTicket(user, category, body),
    intent: 'maintenance'
  }
}

async function handleStaffMessage(
  user: User,
  intent: string,
  _body: string
): Promise<{ reply: string; intent: string }> {
  const ownerId = user.role === 'OWNER' ? user.id : undefined

  switch (intent) {
    case 'monthly_report':
      return {
        reply: formatMonthlyReport(await getMonthlyReport(ownerId)),
        intent
      }
    case 'vacant_units':
      return {
        reply: formatVacantUnits(await getVacantUnits(ownerId)),
        intent
      }
    case 'unpaid_tenants':
      return {
        reply: formatUnpaidTenants(await getUnpaidTenants(ownerId)),
        intent
      }
    default:
      return { reply: STAFF_MENU, intent: 'menu' }
  }
}

async function handleTenantMessage(
  user: User,
  intent: string,
  _body: string
): Promise<{ reply: string; intent: string }> {
  switch (intent) {
    case 'payment_proof':
      setConversation(user.waPhone!, 'payment_proof')
      return {
        reply: 'Silakan kirim *foto* bukti transfer Anda.' + CANCEL_HINT,
        intent
      }
    case 'maintenance':
      setConversation(user.waPhone!, 'maintenance_category')
      return {
        reply: MAINTENANCE_CATEGORY_PROMPT + CANCEL_HINT,
        intent
      }
    case 'help':
      return {
        reply: 'Untuk bantuan hubungi pengelola di 081234567890.',
        intent
      }
    default:
      return { reply: TENANT_MENU, intent: 'menu' }
  }
}

router.post('/', async (req: Request, res: Response) => {
  const twiml = new twilio.twiml.MessagingResponse()
  const from = normalizePhone(req.body.From)
  const body = String(req.body.Body || '').trim()
  const mediaUrl: string | null = req.body.MediaUrl0 || null
  const numMedia = parseInt(req.body.NumMedia || '0', 10)

  let user: User | null = null
  let intent = 'unknown'
  let reply = ''

  try {
    if (from) {
      user = await prisma.user.findFirst({ where: { waPhone: from } })
    }

    if (!user) {
      reply = 'Nomor Anda belum terdaftar. Hubungi pengelola.'
    } else {
      const conversation = getConversation(user.waPhone!)

      if (conversation) {
        const handled = await handleConversation(user, conversation, body, mediaUrl)
        reply = handled.reply
        intent = handled.intent
      } else if (numMedia > 0 && mediaUrl) {
        reply = isStaff(user)
          ? STAFF_MENU
          : await receivePaymentProof(user, mediaUrl)
        intent = isStaff(user) ? 'menu' : 'payment_proof'
      } else if (isStaff(user)) {
        const handled = await handleStaffMessage(user, detectStaffIntent(body), body)
        reply = handled.reply
        intent = handled.intent
      } else {
        const handled = await handleTenantMessage(user, detectIntent(body), body)
        reply = handled.reply
        intent = handled.intent
      }

      // Log inbound message with the resolved intent.
      await prisma.waMessage.create({
        data: {
          userId: user.id,
          direction: 'IN',
          content: body,
          mediaUrl,
          intent
        }
      })
    }
  } catch (error) {
    console.error('Webhook error:', error)
    reply = 'Terjadi kesalahan. Silakan coba lagi.'
  }

  if (reply) twiml.message(reply)

  if (user && reply) {
    try {
      await prisma.waMessage.create({
        data: { userId: user.id, direction: 'OUT', content: reply, intent }
      })
    } catch (error) {
      console.error('Failed to log outgoing message:', error)
    }
  }

  res.type('text/xml').send(twiml.toString())
})

export default router
