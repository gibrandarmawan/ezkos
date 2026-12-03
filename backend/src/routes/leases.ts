import { Router } from 'express'
import prisma from '../lib/prisma'
import { canManageProperty, ownerScope } from '../lib/access'

const router = Router()

function leaseScope(ownerId?: string) {
  return ownerId ? { unit: { property: { ownerId } } } : {}
}

// Get all leases
router.get('/', async (req, res) => {
  try {
    const leases = await prisma.lease.findMany({
      where: leaseScope(ownerScope(req.user!)?.ownerId),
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
    const lease = await prisma.lease.findFirst({
      where: { id: req.params.id, ...leaseScope(ownerScope(req.user!)?.ownerId) },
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

    const unit = await prisma.unit.findUnique({
      where: { id: unitId },
      include: { property: { select: { ownerId: true } } }
    })
    if (!unit) return res.status(404).json({ error: 'Unit not found' })
    if (!canManageProperty(req.user!, unit.property.ownerId)) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke unit ini' })
    }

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
    const existing = await prisma.lease.findUnique({
      where: { id: req.params.id },
      include: { unit: { include: { property: { select: { ownerId: true } } } } }
    })
    if (!existing) return res.status(404).json({ error: 'Lease not found' })
    if (!canManageProperty(req.user!, existing.unit.property.ownerId)) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke sewa ini' })
    }

    const { status } = req.body
    const lease = await prisma.lease.update({
      where: { id: existing.id },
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
