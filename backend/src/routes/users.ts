import { Router } from 'express'
import prisma from '../lib/prisma'

const router = Router()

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

export default router