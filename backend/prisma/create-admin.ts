// Bootstrap the first dashboard login (OWNER role).
// Usage: npx ts-node --transpile-only prisma/create-admin.ts "Name" "62812..." "password"
import bcrypt from 'bcryptjs'
import prisma from '../src/lib/prisma'

async function main() {
  const [name, phone, password] = process.argv.slice(2)
  if (!name || !phone || !password) {
    console.error('Usage: create-admin.ts "Name" "62812xxxxxxx" "password"')
    process.exit(1)
  }
  if (password.length < 8) {
    console.error('Password must be at least 8 characters.')
    process.exit(1)
  }

  const passwordHash = await bcrypt.hash(password, 12)

  const user = await prisma.user.upsert({
    where: { phone },
    update: { passwordHash, role: 'OWNER', name },
    create: { name, phone, role: 'OWNER', passwordHash },
  })

  console.log(`Owner account ready: ${user.name} (${user.phone})`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
