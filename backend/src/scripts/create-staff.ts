/**
 * Create or update a dashboard login (owner/manager).
 *
 * Dev:  npm run user:create -- --email owner@ezkos.local --password rahasia123 \
 *         --name "Budi" --phone 6281234567890 --role OWNER
 * Prod: docker compose exec api node dist/scripts/create-staff.js --email ... --password ...
 *
 * Re-running with the same email updates the password/name/role.
 */
import '../lib/env'
import type { Role } from '@prisma/client'
import prisma from '../lib/prisma'
import { hashPassword } from '../lib/auth'

function arg(name: string): string | undefined {
  const inline = process.argv.find((value) => value.startsWith(`--${name}=`))
  if (inline) return inline.slice(name.length + 3)

  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? undefined : process.argv[index + 1]
}

function usage(): void {
  console.log(
    [
      'Usage: npm run user:create -- --email <email> --password <min 8 chars> \\',
      '         --name <full name> --phone <628...> [--role OWNER|MANAGER] [--wa-phone <628...>]',
      '',
      'Example:',
      '  npm run user:create -- --email owner@ezkos.local --password rahasia123 \\',
      '    --name "Budi" --phone 6281234567890 --role OWNER'
    ].join('\n')
  )
}

async function main() {
  const email = arg('email')?.trim().toLowerCase()
  const password = arg('password')
  const name = arg('name')?.trim()
  const phone = arg('phone')?.trim()
  const waPhone = arg('wa-phone')?.trim()
  const roleArg = (arg('role') || 'OWNER').toUpperCase()

  if (!email || !password || !name || !phone) {
    usage()
    process.exitCode = 1
    return
  }

  if (!email.includes('@')) {
    console.error('Email is not valid:', email)
    process.exitCode = 1
    return
  }

  if (password.length < 8) {
    console.error('Password must be at least 8 characters.')
    process.exitCode = 1
    return
  }

  if (roleArg !== 'OWNER' && roleArg !== 'MANAGER') {
    console.error('Role must be OWNER or MANAGER (tenants use WhatsApp).')
    process.exitCode = 1
    return
  }

  const role = roleArg as Role
  const passwordHash = await hashPassword(password)
  const existing = await prisma.user.findUnique({ where: { email } })

  const data = {
    name,
    phone,
    email,
    passwordHash,
    role,
    ...(waPhone ? { waPhone } : {})
  }

  const user = existing
    ? await prisma.user.update({ where: { id: existing.id }, data })
    : await prisma.user.create({ data })

  console.log(`${existing ? 'Updated' : 'Created'} ${user.role} login: ${user.email} (${user.id})`)
  console.log('Sign in at /login with this email and password.')
}

main()
  .catch((error) => {
    const code = (error as { code?: string })?.code
    if (code === 'P2002') {
      console.error('Phone/WhatsApp number is already used by another user.')
    } else {
      console.error(error)
    }
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
