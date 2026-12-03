import { Router } from 'express'
import prisma from '../lib/prisma'
import { signAuthToken, verifyPassword } from '../lib/auth'
import { requireAuth } from '../middleware/auth'

const router = Router()

// Simple in-memory throttle: 10 failed logins per IP+email per 15 minutes.
// Fine for a single API process (the same assumption as the cron jobs).
const WINDOW_MS = 15 * 60 * 1000
const MAX_FAILURES = 10
const failures = new Map<string, { count: number; resetAt: number }>()

function isBlocked(key: string): boolean {
  const entry = failures.get(key)
  if (!entry) return false
  if (entry.resetAt <= Date.now()) {
    failures.delete(key)
    return false
  }
  return entry.count >= MAX_FAILURES
}

function recordFailure(key: string) {
  const now = Date.now()
  const entry = failures.get(key)
  if (!entry || entry.resetAt <= now) {
    failures.set(key, { count: 1, resetAt: now + WINDOW_MS })
    return
  }
  entry.count++
}

router.post('/login', async (req, res) => {
  const email =
    typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = typeof req.body?.password === 'string' ? req.body.password : ''

  if (!email || !password) {
    return res.status(400).json({ error: 'Email dan kata sandi wajib diisi' })
  }

  const key = `${req.ip}:${email}`
  if (isBlocked(key)) {
    return res.status(429).json({ error: 'Terlalu banyak percobaan masuk. Coba lagi nanti.' })
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, role: true, passwordHash: true }
    })

    const passwordOk =
      user?.passwordHash != null && (await verifyPassword(password, user.passwordHash))

    if (!user || !passwordOk || (user.role !== 'OWNER' && user.role !== 'MANAGER')) {
      recordFailure(key)
      return res.status(401).json({ error: 'Email atau kata sandi salah' })
    }

    failures.delete(key)
    res.json({
      token: signAuthToken(user),
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    })
  } catch (error) {
    console.error('Login failed:', error)
    const message =
      error instanceof Error && error.message.includes('JWT_SECRET')
        ? 'Server belum dikonfigurasi untuk login (JWT_SECRET)'
        : 'Gagal memproses login'
    res.status(500).json({ error: message })
  }
})

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user })
})

export default router
