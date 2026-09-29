import type { ReactNode } from 'react'

const TONES = {
  gray: 'bg-gray-500/10 text-gray-600 dark:text-gray-300',
  green: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  yellow: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  red: 'bg-red-500/10 text-red-600 dark:text-red-400',
  blue: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  purple: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
} as const

type Tone = keyof typeof TONES

const STATUS_TONE: Record<string, Tone> = {
  // unit status
  VACANT: 'gray',
  OCCUPIED: 'green',
  UNDER_MAINTENANCE: 'yellow',
  // lease status
  ACTIVE: 'green',
  EXPIRED: 'gray',
  TERMINATED: 'red',
  // payment status
  PENDING: 'yellow',
  VERIFIED: 'green',
  REJECTED: 'red',
  // maintenance status
  OPEN: 'red',
  IN_PROGRESS: 'blue',
  RESOLVED: 'green',
  // priority
  LOW: 'gray',
  MEDIUM: 'blue',
  URGENT: 'red',
  // role
  OWNER: 'purple',
  MANAGER: 'blue',
  TENANT: 'gray',
}

export function Badge({ children, tone }: { children: ReactNode; tone?: Tone }) {
  const resolved = tone ?? (typeof children === 'string' ? STATUS_TONE[children] : undefined) ?? 'gray'
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${TONES[resolved]}`}
    >
      {children}
    </span>
  )
}
