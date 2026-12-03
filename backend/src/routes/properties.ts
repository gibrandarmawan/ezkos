import { Router } from 'express'
import prisma from '../lib/prisma'
import { canManageProperty, ownerScope } from '../lib/access'

const router = Router()

// Get all properties (owners only see their own)
router.get('/', async (req, res) => {
  try {
    const properties = await prisma.property.findMany({
      where: ownerScope(req.user!),
      include: {
        units: true,
        owner: {
          select: { id: true, name: true, phone: true }
        }
      }
    })
    res.json(properties)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch properties' })
  }
})

// Get single property
router.get('/:id', async (req, res) => {
  try {
    const property = await prisma.property.findFirst({
      where: { id: req.params.id, ...ownerScope(req.user!) },
      include: {
        units: true,
        owner: {
          select: { id: true, name: true, phone: true }
        }
      }
    })
    if (!property) return res.status(404).json({ error: 'Property not found' })
    res.json(property)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch property' })
  }
})

// Create property (owners can only create properties for themselves)
router.post('/', async (req, res) => {
  try {
    const { ownerId, name, address, city, totalUnits } = req.body
    const resolvedOwnerId = req.user!.role === 'OWNER' ? req.user!.id : ownerId

    if (!resolvedOwnerId) {
      return res.status(400).json({ error: 'ownerId is required' })
    }

    const property = await prisma.property.create({
      data: { ownerId: resolvedOwnerId, name, address, city, totalUnits }
    })
    res.status(201).json(property)
  } catch (error) {
    res.status(500).json({ error: 'Failed to create property' })
  }
})

// Update property
router.put('/:id', async (req, res) => {
  try {
    const existing = await prisma.property.findUnique({ where: { id: req.params.id } })
    if (!existing) return res.status(404).json({ error: 'Property not found' })
    if (!canManageProperty(req.user!, existing.ownerId)) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke properti ini' })
    }

    const { name, address, city, totalUnits } = req.body
    const property = await prisma.property.update({
      where: { id: existing.id },
      data: { name, address, city, totalUnits }
    })
    res.json(property)
  } catch (error) {
    res.status(500).json({ error: 'Failed to update property' })
  }
})

// Delete property
router.delete('/:id', async (req, res) => {
  try {
    const existing = await prisma.property.findUnique({ where: { id: req.params.id } })
    if (!existing) return res.status(404).json({ error: 'Property not found' })
    if (!canManageProperty(req.user!, existing.ownerId)) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke properti ini' })
    }

    await prisma.property.delete({ where: { id: existing.id } })
    res.json({ message: 'Property deleted' })
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete property' })
  }
})

export default router
