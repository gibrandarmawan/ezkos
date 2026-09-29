import prisma from '../src/lib/prisma'

async function main() {
  const owner = await prisma.user.create({
    data: { name: 'Budi Santoso', phone: '6281111111111', role: 'OWNER' },
  })

  const tenant = await prisma.user.create({
    data: { name: 'Siti Aminah', phone: '6282222222222', role: 'TENANT' },
  })

  const property = await prisma.property.create({
    data: {
      ownerId: owner.id,
      name: 'Kos Melati',
      address: 'Jl. Melati No. 5',
      city: 'Bandung',
      totalUnits: 3,
    },
  })

  const [unitA1, unitA2, unitA3] = await Promise.all([
    prisma.unit.create({
      data: { propertyId: property.id, unitNumber: 'A1', floor: 1, rentAmount: 1500000, status: 'OCCUPIED' },
    }),
    prisma.unit.create({
      data: { propertyId: property.id, unitNumber: 'A2', floor: 1, rentAmount: 1500000, status: 'VACANT' },
    }),
    prisma.unit.create({
      data: { propertyId: property.id, unitNumber: 'A3', floor: 2, rentAmount: 1750000, status: 'UNDER_MAINTENANCE' },
    }),
  ])

  await prisma.lease.create({
    data: {
      unitId: unitA1.id,
      tenantId: tenant.id,
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
      monthlyRent: 1500000,
      status: 'ACTIVE',
    },
  })

  await prisma.maintenanceRequest.create({
    data: {
      unitId: unitA3.id,
      tenantId: tenant.id,
      category: 'AC rusak',
      description: 'AC tidak dingin sejak kemarin',
      priority: 'URGENT',
      status: 'OPEN',
      createdAt: new Date('2026-07-28T09:00:00Z'),
    },
  })

  await prisma.maintenanceRequest.create({
    data: {
      unitId: unitA1.id,
      tenantId: tenant.id,
      category: 'Keran bocor',
      description: 'Keran wastafel bocor',
      priority: 'MEDIUM',
      status: 'IN_PROGRESS',
      createdAt: new Date('2026-07-25T09:00:00Z'),
    },
  })

  console.log('Seed complete.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
