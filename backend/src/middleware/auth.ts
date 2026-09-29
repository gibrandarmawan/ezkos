import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET!
const COOKIE_NAME = 'session'
const TOKEN_TTL = '7d'

export interface AuthPayload {
  userId: string
  role: 'OWNER' | 'MANAGER'
}

export function issueSessionCookie(res: Response, payload: AuthPayload) {
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_TTL })
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  })
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(COOKIE_NAME)
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthPayload
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE_NAME]
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  try {
    req.auth = jwt.verify(token, JWT_SECRET) as AuthPayload
    next()
  } catch {
    return res.status(401).json({ error: 'Unauthorized' })
  }
}
