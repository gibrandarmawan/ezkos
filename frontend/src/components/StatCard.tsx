import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

const TONES = {
  brand: 'bg-[var(--color-brand-soft)] text-[var(--color-brand)]',
  accent: 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]',
  neutral: 'bg-[var(--color-surface-hover)] text-[var(--color-text-muted)]',
} as const

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'neutral',
  to,
}: {
  label: string
  value: ReactNode
  hint?: string
  icon?: ReactNode
  tone?: keyof typeof TONES
  to?: string
}) {
  const content = (
    <>
      <div className="flex items-start justify-between">
        <p className="text-sm text-[var(--color-text-muted)]">{label}</p>
        {icon && (
          <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${TONES[tone]}`}>
            {icon}
          </div>
        )}
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--color-text)]">{value}</p>
      {hint && <p className="mt-1 text-xs text-[var(--color-text-muted)]">{hint}</p>}
    </>
  )

  const className =
    'block rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-card)] transition-all hover:shadow-md' +
    (to ? ' hover:-translate-y-0.5 hover:border-[var(--color-brand)]' : '')

  if (to) {
    return (
      <Link to={to} className={className}>
        {content}
      </Link>
    )
  }

  return <div className={className}>{content}</div>
}
