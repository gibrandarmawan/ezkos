import { Router } from 'express'
import prisma from '../lib/prisma'
import { canManageProperty, propertyScope } from '../lib/access'

const router = Router()

async function findUnitWithOwner(id: string) {
  return prisma.unit.findUnique({
    where: { id },
    include: { property: { select: { ownerId: true } } }
  })
}

// Get all units (with property + active lease)
router.get('/', async (req, res) => {
  try {
    const units = await prisma.unit.findMany({
      where: propertyScope(req.user!),
      include: {
        property: { select: { id: true, name: true, city: true } },
        leases: {
          where: { status: 'ACTIVE' },
          include: {
            tenant: { select: { id: true, name: true, phone: true } }
          }
        }
      },
      orderBy: [{ property: { name: 'asc' } }, { unitNumber: 'asc' }]
    })
    res.json(units)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch units' })
  }
})

// Get all units for a property
router.get('/property/:propertyId', async (req, res) => {
  try {
    const property = await prisma.property.findUnique({
      where: { id: req.params.propertyId }
    })
    if (!property) return res.status(404).json({ error: 'Property not found' })
    if (!canManageProperty(req.user!, property.ownerId)) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke properti ini' })
    }

    const units = await prisma.unit.findMany({
      where: { propertyId: property.id },
      include: {
        leases: {
          where: { status: 'ACTIVE' },
          include: {
            tenant: {
              select: { id: true, name: true, phone: true }
            }
          }
        }
      }
    })
    res.json(units)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch units' })
  }
})

// Create unit
router.post('/', async (req, res) => {
  try {
    const { propertyId, unitNumber, floor, rentAmount } = req.body

    const property = await prisma.property.findUnique({ where: { id: propertyId } })
    if (!property) return res.status(404).json({ error: 'Property not found' })
    if (!canManageProperty(req.user!, property.ownerId)) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke properti ini' })
    }

    const unit = await prisma.unit.create({
      data: { propertyId, unitNumber, floor, rentAmount }
    })
    res.status(201).json(unit)
  } catch (error) {
    res.status(500).json({ error: 'Failed to create unit' })
  }
})

// Update unit status
router.put('/:id', async (req, res) => {
  try {
    const existing = await findUnitWithOwner(req.params.id)
    if (!existing) return res.status(404).json({ error: 'Unit not found' })
    if (!canManageProperty(req.user!, existing.property.ownerId)) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke unit ini' })
    }

    const { unitNumber, floor, rentAmount, status } = req.body
    const unit = await prisma.unit.update({
      where: { id: existing.id },
      data: { unitNumber, floor, rentAmount, status }
    })
    res.json(unit)
  } catch (error) {
    res.status(500).json({ error: 'Failed to update unit' })
  }
})

// Delete unit
router.delete('/:id', async (req, res) => {
  try {
    const existing = await findUnitWithOwner(req.params.id)
    if (!existing) return res.status(404).json({ error: 'Unit not found' })
    if (!canManageProperty(req.user!, existing.property.ownerId)) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke unit ini' })
    }

    await prisma.unit.delete({ where: { id: existing.id } })
    res.json({ message: 'Unit deleted' })
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete unit' })
  }
})

export default router
