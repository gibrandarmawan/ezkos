import type { AuthUser } from '../middleware/auth'

/**
 * Managers operate every property; owners only see the properties they own.
 * The returned fragment is spread into Prisma `where` clauses.
 */
export function ownerScope(user: AuthUser): { ownerId: string } | undefined {
  return user.role === 'OWNER' ? { ownerId: user.id } : undefined
}

/** Filter for models that reach properties through a `property` relation. */
export function propertyScope(user: AuthUser): { property?: { ownerId: string } } {
  const scope = ownerScope(user)
  return scope ? { property: scope } : {}
}

export function canManageProperty(user: AuthUser, ownerId: string): boolean {
  return user.role === 'MANAGER' || user.id === ownerId
}
