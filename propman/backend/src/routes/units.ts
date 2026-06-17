import { Router } from 'express'
import prisma from '../lib/prisma'

const router = Router()

// Get all units for a property
router.get('/property/:propertyId', async (req, res) => {
  try {
    const units = await prisma.unit.findMany({
      where: { propertyId: req.params.propertyId },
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
    const { unitNumber, floor, rentAmount, status } = req.body
    const unit = await prisma.unit.update({
      where: { id: req.params.id },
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
    await prisma.unit.delete({ where: { id: req.params.id } })
    res.json({ message: 'Unit deleted' })
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete unit' })
  }
})

export default router