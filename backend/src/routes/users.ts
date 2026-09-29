import { Router } from 'express'
import prisma from '../lib/prisma'

const router = Router()

const ROLES = ['OWNER', 'MANAGER', 'TENANT']

// Get all users
router.get('/', async (req, res) => {
  try {
    const users = await prisma.user.findMany()
    res.json(users)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users' })
  }
})

// Create user
router.post('/', async (req, res) => {
  try {
    const { name, phone, waPhone, role } = req.body
    const user = await prisma.user.create({
      data: { name, phone, waPhone, role }
    })
    res.status(201).json(user)
  } catch (error) {
    res.status(500).json({ error: 'Failed to create user' })
  }
})

// Update user
router.put('/:id', async (req, res) => {
  try {
    const { name, phone, waPhone, role } = req.body
    if (role && !ROLES.includes(role)) {
      return res.status(400).json({ error: `Invalid role: ${role}` })
    }
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { name, phone, waPhone: waPhone || null, role }
    })
    res.json(user)
  } catch (error: any) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'User not found' })
    }
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Phone or WhatsApp number already in use' })
    }
    res.status(500).json({ error: 'Failed to update user' })
  }
})

// Bulk create users (Excel/CSV import)
router.post('/bulk', async (req, res) => {
  try {
    const rows = req.body.users
    if (!Array.isArray(rows)) {
      return res.status(400).json({ error: 'users must be an array' })
    }

    const created: unknown[] = []
    const failed: { row: number; name: string; phone: string; error: string }[] = []

    for (let i = 0; i < rows.length; i++) {
      const { name, phone, waPhone, role } = rows[i]
      if (!name || !phone) {
        failed.push({ row: i + 1, name, phone, error: 'Name and phone are required' })
        continue
      }
      if (!ROLES.includes(role)) {
        failed.push({ row: i + 1, name, phone, error: `Invalid role: ${role}` })
        continue
      }
      try {
        const user = await prisma.user.create({
          data: { name, phone, waPhone: waPhone || null, role }
        })
        created.push(user)
      } catch (error) {
        failed.push({ row: i + 1, name, phone, error: 'Phone or WhatsApp number already exists' })
      }
    }

    res.status(201).json({ created, failed })
  } catch (error) {
    res.status(500).json({ error: 'Failed to import users' })
  }
})

export default router