import type { NextFunction, Request, Response } from 'express'
import type { Role } from '@prisma/client'
import prisma from '../lib/prisma'
import { verifyAuthToken } from '../lib/auth'

export interface AuthUser {
  id: string
  name: string
  email: string | null
  role: Role
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

/**
 * Requires a valid staff session. Owners and managers may use the dashboard;
 * tenants and unknown/deleted users are rejected even if the JWT is valid.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Silakan masuk terlebih dahulu' })
  }

  const payload = verifyAuthToken(header.slice('Bearer '.length).trim())
  if (!payload) {
    return res.status(401).json({ error: 'Sesi tidak valid atau sudah berakhir' })
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, name: true, email: true, role: true }
    })

    if (!user || (user.role !== 'OWNER' && user.role !== 'MANAGER')) {
      return res.status(401).json({ error: 'Akun tidak memiliki akses dashboard' })
    }

    req.user = user
    next()
  } catch (error) {
    console.error('Failed to verify session:', error)
    res.status(500).json({ error: 'Gagal memverifikasi sesi' })
  }
}

/** Manager-only operations, e.g. triggering reminders for every property. */
export function requireManager(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== 'MANAGER') {
    return res.status(403).json({ error: 'Hanya pengelola yang dapat melakukan tindakan ini' })
  }
  next()
}
