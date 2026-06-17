import { Router } from 'express'
import prisma from '../lib/prisma'

const router = Router()

// Get all leases
router.get('/', async (req, res) => {
  try {
    const leases = await prisma.lease.findMany({
      include: {
        unit: true,
        tenant: {
          select: { id: true, name: true, phone: true }
        }
      }
    })
    res.json(leases)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch leases' })
  }
})

// Get single lease
router.get('/:id', async (req, res) => {
  try {
    const lease = await prisma.lease.findUnique({
      where: { id: req.params.id },
      include: {
        unit: true,
        tenant: {
          select: { id: true, name: true, phone: true }
        },
        payments: true
      }
    })
    if (!lease) return res.status(404).json({ error: 'Lease not found' })
    res.json(lease)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch lease' })
  }
})

// Create lease
router.post('/', async (req, res) => {
  try {
    const { unitId, tenantId, startDate, endDate, monthlyRent } = req.body
    const lease = await prisma.lease.create({
      data: {
        unitId,
        tenantId,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        monthlyRent
      }
    })
    await prisma.unit.update({
      where: { id: unitId },
      data: { status: 'OCCUPIED' }
    })
    res.status(201).json(lease)
  } catch (error) {
    res.status(500).json({ error: 'Failed to create lease' })
  }
})

// Update lease status
router.put('/:id', async (req, res) => {
  try {
    const { status } = req.body
    const lease = await prisma.lease.update({
      where: { id: req.params.id },
      data: { status }
    })
    if (status === 'EXPIRED' || status === 'TERMINATED') {
      await prisma.unit.update({
        where: { id: lease.unitId },
        data: { status: 'VACANT' }
      })
    }
    res.json(lease)
  } catch (error) {
    res.status(500).json({ error: 'Failed to update lease' })
  }
})

export default router