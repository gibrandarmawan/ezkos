/**
 * Password hashing and dashboard session tokens.
 *
 * Passwords use Node's built-in scrypt (no native build deps); sessions are
 * stateless HS256 JWTs signed with JWT_SECRET. Tokens are only issued to staff
 * (owner/manager) — tenants interact through WhatsApp.
 */
import crypto from 'crypto'
import jwt from 'jsonwebtoken'
import type { Role } from '@prisma/client'

const KEY_LENGTH = 64
const TOKEN_TTL_SECONDS = Number(process.env.JWT_EXPIRES_SECONDS || 12 * 60 * 60)

function scrypt(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, KEY_LENGTH, (error, derived) => {
      if (error) reject(error)
      else resolve(derived)
    })
  })
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = await scrypt(password, salt)
  return `scrypt:${salt}:${derived.toString('hex')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, hash] = stored.split(':')
  if (scheme !== 'scrypt' || !salt || !hash) return false

  const expected = Buffer.from(hash, 'hex')
  const derived = await scrypt(password, salt)
  return expected.length === derived.length && crypto.timingSafeEqual(expected, derived)
}

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error('JWT_SECRET is not configured')
  return secret
}

export interface AuthTokenPayload {
  sub: string
  role: Role
}

export function signAuthToken(user: { id: string; role: Role }): string {
  return jwt.sign({ sub: user.id, role: user.role }, jwtSecret(), {
    algorithm: 'HS256',
    expiresIn: TOKEN_TTL_SECONDS
  })
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    const decoded = jwt.verify(token, jwtSecret(), { algorithms: ['HS256'] })
    if (typeof decoded !== 'object' || decoded === null) return null

    const { sub, role } = decoded as { sub?: unknown; role?: unknown }
    if (typeof sub !== 'string') return null
    if (role !== 'OWNER' && role !== 'MANAGER') return null

    return { sub, role }
  } catch {
    return null
  }
}
