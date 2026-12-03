import { Router } from 'express'
import type { Prisma, Role } from '@prisma/client'
import prisma from '../lib/prisma'
import { hashPassword } from '../lib/auth'
import { ownerScope } from '../lib/access'

const router = Router()

const publicUserSelect = {
  id: true,
  name: true,
  phone: true,
  waPhone: true,
  email: true,
  role: true,
  createdAt: true
} satisfies Prisma.UserSelect

// Get users. Managers see everyone; owners see themselves plus tenants who
// rent one of their properties (staff accounts are managed by managers).
router.get('/', async (req, res) => {
  try {
    const scope = ownerScope(req.user!)
    const where: Prisma.UserWhereInput = scope
      ? {
          OR: [
            { id: scope.ownerId },
            {
              role: 'TENANT',
              leases: { some: { unit: { property: scope } } }
            }
          ]
        }
      : {}

    const users = await prisma.user.findMany({
      where,
      select: publicUserSelect,
      orderBy: { name: 'asc' }
    })
    res.json(users)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users' })
  }
})

// Create user. Tenants are added without credentials; staff accounts require
// an email + password so they can sign in to the dashboard.
router.post('/', async (req, res) => {
  try {
    const { name, phone, waPhone, role, email, password } = req.body as {
      name?: string
      phone?: string
      waPhone?: string | null
      role?: Role
      email?: string
      password?: string
    }

    if (!name || !phone || !role) {
      return res.status(400).json({ error: 'Nama, nomor telepon, dan peran wajib diisi' })
    }

    if (req.user!.role === 'OWNER' && role !== 'TENANT') {
      return res.status(403).json({ error: 'Pemilik hanya dapat menambahkan penyewa' })
    }

    const isStaff = role === 'OWNER' || role === 'MANAGER'
    const normalizedEmail = email?.trim().toLowerCase()

    if (isStaff) {
      if (!normalizedEmail || !normalizedEmail.includes('@')) {
        return res.status(400).json({ error: 'Email wajib diisi untuk akun pengelola/pemilik' })
      }
      if (!password || password.length < 8) {
        return res
          .status(400)
          .json({ error: 'Kata sandi wajib diisi, minimal 8 karakter untuk akun pengelola/pemilik' })
      }
    }

    const user = await prisma.user.create({
      data: {
        name,
        phone,
        waPhone: waPhone || null,
        role,
        ...(isStaff
          ? { email: normalizedEmail, passwordHash: await hashPassword(password!) }
          : {})
      },
      select: publicUserSelect
    })
    res.status(201).json(user)
  } catch (error) {
    const code = (error as { code?: string })?.code
    if (code === 'P2002') {
      return res.status(409).json({ error: 'Email, nomor telepon, atau WhatsApp sudah terdaftar' })
    }
    res.status(500).json({ error: 'Failed to create user' })
  }
})

export default router
