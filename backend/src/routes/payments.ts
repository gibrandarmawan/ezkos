import { Router } from 'express'
import prisma from '../lib/prisma'
import { notifyUser } from '../lib/notifications'
import { formatRupiah } from '../lib/reports'
import { canManageProperty, ownerScope } from '../lib/access'

const router = Router()

function paymentScope(ownerId?: string) {
  return ownerId ? { lease: { unit: { property: { ownerId } } } } : {}
}

// Get all payments
router.get('/', async (req, res) => {
  try {
    const payments = await prisma.payment.findMany({
      where: paymentScope(ownerScope(req.user!)?.ownerId),
      include: {
        tenant: {
          select: { id: true, name: true, phone: true }
        },
        lease: {
          include: { unit: true }
        }
      }
    })
    res.json(payments)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch payments' })
  }
})

// Get payments by tenant
router.get('/tenant/:tenantId', async (req, res) => {
  try {
    const payments = await prisma.payment.findMany({
      where: {
        tenantId: req.params.tenantId,
        ...paymentScope(ownerScope(req.user!)?.ownerId)
      },
      include: {
        lease: {
          include: { unit: true }
        }
      }
    })
    res.json(payments)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch payments' })
  }
})

// Create payment
router.post('/', async (req, res) => {
  try {
    const { leaseId, tenantId, amount, dueDate } = req.body

    const lease = await prisma.lease.findUnique({
      where: { id: leaseId },
      include: { unit: { include: { property: { select: { ownerId: true } } } } }
    })
    if (!lease) return res.status(404).json({ error: 'Lease not found' })
    if (!canManageProperty(req.user!, lease.unit.property.ownerId)) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke sewa ini' })
    }

    const payment = await prisma.payment.create({
      data: {
        leaseId,
        tenantId,
        amount,
        dueDate: new Date(dueDate),
        status: 'PENDING'
      }
    })
    res.status(201).json(payment)
  } catch (error) {
    res.status(500).json({ error: 'Failed to create payment' })
  }
})

// Verify or reject payment proof
router.put('/:id/verify', async (req, res) => {
  try {
    const existing = await prisma.payment.findUnique({
      where: { id: req.params.id },
      include: { lease: { include: { unit: { include: { property: { select: { ownerId: true } } } } } } }
    })
    if (!existing) return res.status(404).json({ error: 'Payment not found' })
    if (!canManageProperty(req.user!, existing.lease.unit.property.ownerId)) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke pembayaran ini' })
    }

    const { status, proofUrl } = req.body
    const payment = await prisma.payment.update({
      where: { id: existing.id },
      data: {
        status,
        proofUrl,
        paidAt: status === 'VERIFIED' ? new Date() : null
      }
    })

    // Notify tenant of the verification result (P3).
    if (status === 'VERIFIED' || status === 'REJECTED') {
      const message =
        status === 'VERIFIED'
          ? `Pembayaran sewa sebesar ${formatRupiah(payment.amount)} telah diverifikasi. Terima kasih!`
          : `Bukti pembayaran sebesar ${formatRupiah(payment.amount)} ditolak. Mohon kirim ulang foto bukti transfer yang benar.`
      notifyUser(payment.tenantId, `payment_${status.toLowerCase()}:${payment.id}`, message)
    }

    res.json(payment)
  } catch (error) {
    res.status(500).json({ error: 'Failed to update payment' })
  }
})

export default router
