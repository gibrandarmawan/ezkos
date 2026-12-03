import { Router } from 'express'
import prisma from '../lib/prisma'
import { getMonthlyReport } from '../lib/reports'
import { ownerScope } from '../lib/access'

const router = Router()

// Dashboard summary: revenue/occupancy plus work-queue counts.
// Owners are always scoped to their own properties; managers may pass
// ?ownerId= to focus on a single owner.
router.get('/summary', async (req, res) => {
  try {
    const ownScope = ownerScope(req.user!)
    const requestedOwnerId = typeof req.query.ownerId === 'string' ? req.query.ownerId : undefined
    const ownerId = ownScope ? ownScope.ownerId : requestedOwnerId
    const scope = ownerId ? { ownerId } : undefined

    const [report, pendingPayments, proofsToVerify, openTickets, tenantCount, activeLeases] =
      await Promise.all([
        getMonthlyReport(ownerId),
        prisma.payment.count({
          where: { status: 'PENDING', lease: { unit: { property: scope } } }
        }),
        prisma.payment.count({
          where: {
            status: 'PENDING',
            proofUrl: { not: null },
            lease: { unit: { property: scope } }
          }
        }),
        prisma.maintenanceRequest.count({
          where: { status: { in: ['OPEN', 'IN_PROGRESS'] }, unit: { property: scope } }
        }),
        prisma.user.count({
          where: {
            role: 'TENANT',
            ...(scope ? { leases: { some: { unit: { property: scope } } } } : {})
          }
        }),
        prisma.lease.count({
          where: { status: 'ACTIVE', unit: { property: scope } }
        })
      ])

    res.json({
      month: report.monthLabel,
      revenue: report.revenue,
      expected: report.expected,
      outstanding: report.outstanding,
      totalUnits: report.totalUnits,
      occupied: report.occupied,
      vacant: report.vacant,
      underMaintenance: report.underMaintenance,
      occupancyRate: report.occupancyRate,
      pendingPayments,
      proofsToVerify,
      openTickets,
      tenantCount,
      activeLeases
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch summary' })
  }
})

export default router
