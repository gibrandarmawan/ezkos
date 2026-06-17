import { Router } from 'express'
import prisma from '../lib/prisma'

const router = Router()

// Get all maintenance requests
router.get('/', async (req, res) => {
  try {
    const requests = await prisma.maintenanceRequest.findMany({
      include: {
        unit: {
          include: { property: true }
        },
        tenant: {
          select: { id: true, name: true, phone: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    })
    res.json(requests)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch maintenance requests' })
  }
})

// Get single request
router.get('/:id', async (req, res) => {
  try {
    const request = await prisma.maintenanceRequest.findUnique({
      where: { id: req.params.id },
      include: {
        unit: {
          include: { property: true }
        },
        tenant: {
          select: { id: true, name: true, phone: true }
        }
      }
    })
    if (!request) return res.status(404).json({ error: 'Request not found' })
    res.json(request)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch request' })
  }
})

// Create maintenance request
router.post('/', async (req, res) => {
  try {
    const { unitId, tenantId, category, description, priority } = req.body
    const request = await prisma.maintenanceRequest.create({
      data: { unitId, tenantId, category, description, priority }
    })
    await prisma.unit.update({
      where: { id: unitId },
      data: { status: 'UNDER_MAINTENANCE' }
    })
    res.status(201).json(request)
  } catch (error) {
    res.status(500).json({ error: 'Failed to create maintenance request' })
  }
})

// Update maintenance status
router.put('/:id', async (req, res) => {
  try {
    const { status } = req.body
    const request = await prisma.maintenanceRequest.update({
      where: { id: req.params.id },
      data: {
        status,
        resolvedAt: status === 'RESOLVED' ? new Date() : null
      }
    })
    if (status === 'RESOLVED') {
      await prisma.unit.update({
        where: { id: request.unitId },
        data: { status: 'OCCUPIED' }
      })
    }
    res.json(request)
  } catch (error) {
    res.status(500).json({ error: 'Failed to update maintenance request' })
  }
})

export default router