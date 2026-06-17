import { Router } from 'express'
import prisma from '../lib/prisma'

const router = Router()

// Get all payments
router.get('/', async (req, res) => {
  try {
    const payments = await prisma.payment.findMany({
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
      where: { tenantId: req.params.tenantId },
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
    const { status, proofUrl } = req.body
    const payment = await prisma.payment.update({
      where: { id: req.params.id },
      data: {
        status,
        proofUrl,
        paidAt: status === 'VERIFIED' ? new Date() : null
      }
    })
    res.json(payment)
  } catch (error) {
    res.status(500).json({ error: 'Failed to update payment' })
  }
})

export default router