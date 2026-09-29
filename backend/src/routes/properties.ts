import { Router } from 'express'
import prisma from '../lib/prisma'

const router = Router()

// Get all properties
router.get('/', async (req, res) => {
  try {
    const properties = await prisma.property.findMany({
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
    const property = await prisma.property.findUnique({
      where: { id: req.params.id },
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

// Create property
router.post('/', async (req, res) => {
  try {
    const { ownerId, name, address, city, totalUnits, description, logoColor, bankName, bankAccountNumber, bankAccountName } = req.body
    const property = await prisma.property.create({
      data: { ownerId, name, address, city, totalUnits, description, logoColor, bankName, bankAccountNumber, bankAccountName }
    })
    res.status(201).json(property)
  } catch (error) {
    res.status(500).json({ error: 'Failed to create property' })
  }
})

// Update property
router.put('/:id', async (req, res) => {
  try {
    const { name, address, city, totalUnits, description, logoColor, bankName, bankAccountNumber, bankAccountName } = req.body
    const property = await prisma.property.update({
      where: { id: req.params.id },
      data: { name, address, city, totalUnits, description, logoColor, bankName, bankAccountNumber, bankAccountName }
    })
    res.json(property)
  } catch (error) {
    res.status(500).json({ error: 'Failed to update property' })
  }
})

// Delete property
router.delete('/:id', async (req, res) => {
  try {
    await prisma.property.delete({ where: { id: req.params.id } })
    res.json({ message: 'Property deleted' })
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete property' })
  }
})

export default router