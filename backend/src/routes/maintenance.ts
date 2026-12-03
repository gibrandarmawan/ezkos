import { Router } from 'express'
import prisma from '../lib/prisma'
import { notifyUser } from '../lib/notifications'
import { canManageProperty, ownerScope } from '../lib/access'

const router = Router()

function maintenanceScope(ownerId?: string) {
  return ownerId ? { unit: { property: { ownerId } } } : {}
}

// Get all maintenance requests
router.get('/', async (req, res) => {
  try {
    const requests = await prisma.maintenanceRequest.findMany({
      where: maintenanceScope(ownerScope(req.user!)?.ownerId),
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
    const request = await prisma.maintenanceRequest.findFirst({
      where: {
        id: req.params.id,
        ...maintenanceScope(ownerScope(req.user!)?.ownerId)
      },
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

    const unit = await prisma.unit.findUnique({
      where: { id: unitId },
      include: { property: { select: { ownerId: true } } }
    })
    if (!unit) return res.status(404).json({ error: 'Unit not found' })
    if (!canManageProperty(req.user!, unit.property.ownerId)) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke unit ini' })
    }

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
    const existing = await prisma.maintenanceRequest.findUnique({
      where: { id: req.params.id },
      include: { unit: { include: { property: { select: { ownerId: true } } } } }
    })
    if (!existing) return res.status(404).json({ error: 'Request not found' })
    if (!canManageProperty(req.user!, existing.unit.property.ownerId)) {
      return res.status(403).json({ error: 'Anda tidak memiliki akses ke tiket ini' })
    }

    const { status } = req.body
    const request = await prisma.maintenanceRequest.update({
      where: { id: existing.id },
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

    // Keep the tenant in the loop at each transition (P4).
    if (status === 'IN_PROGRESS' || status === 'RESOLVED') {
      const message =
        status === 'IN_PROGRESS'
          ? `Laporan kerusakan Anda (${request.category}) sedang ditangani.`
          : `Laporan kerusakan Anda (${request.category}) sudah selesai. Terima kasih!`
      notifyUser(request.tenantId, `maintenance_${status.toLowerCase()}:${request.id}`, message)
    }

    res.json(request)
  } catch (error) {
    res.status(500).json({ error: 'Failed to update maintenance request' })
  }
})

export default router
