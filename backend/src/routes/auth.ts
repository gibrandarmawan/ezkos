import { Router } from 'express'
import bcrypt from 'bcryptjs'
import rateLimit from 'express-rate-limit'
import prisma from '../lib/prisma'
import { issueSessionCookie, clearSessionCookie, requireAuth } from '../middleware/auth'

const router = Router()

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again later.' },
})

// Log in with phone + password
router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { phone, password } = req.body
    if (!phone || !password) {
      return res.status(400).json({ error: 'Phone and password are required' })
    }

    const user = await prisma.user.findUnique({ where: { phone } })
    if (!user || !user.passwordHash || (user.role !== 'OWNER' && user.role !== 'MANAGER')) {
      return res.status(401).json({ error: 'Invalid credentials' })
    }

    const valid = await bcrypt.compare(password, user.passwordHash)
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' })
    }

    issueSessionCookie(res, { userId: user.id, role: user.role })
    res.json({ id: user.id, name: user.name, phone: user.phone, role: user.role })
  } catch (error) {
    res.status(500).json({ error: 'Login failed' })
  }
})

// Log out
router.post('/logout', (req, res) => {
  clearSessionCookie(res)
  res.json({ message: 'Logged out' })
})

// Current session
router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } })
    if (!user) return res.status(401).json({ error: 'Unauthorized' })
    res.json({ id: user.id, name: user.name, phone: user.phone, role: user.role })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch session' })
  }
})

export default router
