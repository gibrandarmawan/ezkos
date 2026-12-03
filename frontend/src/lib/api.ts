import type {
  AuthUser,
  Lease,
  LeaseStatus,
  MaintenanceRequest,
  MaintenanceStatus,
  Notification,
  Payment,
  Priority,
  Property,
  ReminderRunResult,
  ReportSummary,
  Role,
  Unit,
  UnitStatus,
  User
} from './types'

const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
const TOKEN_KEY = 'ezkos.token'

/** Fired when the API rejects a stored session so the app can send the user to /login. */
export const UNAUTHORIZED_EVENT = 'ezkos:unauthorized'

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // storage blocked (private mode) — session stays in memory only
  }
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function isLoginRequest(path: string): boolean {
  return path === '/api/auth/login'
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()

  const response = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {})
    }
  })

  if (!response.ok) {
    let message = `Permintaan gagal (${response.status})`
    try {
      const data = (await response.json()) as { error?: string }
      if (data?.error) message = data.error
    } catch {
      // response had no JSON body
    }

    if (response.status === 401 && !isLoginRequest(path)) {
      setToken(null)
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    }

    throw new ApiError(message, response.status)
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

/** Twilio media is stored on the API host; make relative paths absolute. */
export function mediaUrl(path: string | null | undefined): string {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  return `${BASE}${path}`
}

export interface CreatePropertyInput {
  ownerId: string
  name: string
  address: string
  city: string
  totalUnits: number
}

export interface CreateUnitInput {
  propertyId: string
  unitNumber: string
  floor: number | null
  rentAmount: number
}

export interface CreateUserInput {
  name: string
  phone: string
  waPhone: string | null
  role: Role
  email?: string
  password?: string
}

export interface CreateLeaseInput {
  unitId: string
  tenantId: string
  startDate: string
  endDate: string
  monthlyRent: number
}

export interface CreatePaymentInput {
  leaseId: string
  tenantId: string
  amount: number
  dueDate: string
}

export interface CreateMaintenanceInput {
  unitId: string
  tenantId: string
  category: string
  description: string
  priority: Priority
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      }),
    me: () => request<{ user: AuthUser }>('/api/auth/me')
  },
  properties: {
    list: () => request<Property[]>('/api/properties'),
    create: (input: CreatePropertyInput) =>
      request<Property>('/api/properties', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: Partial<CreatePropertyInput>) =>
      request<Property>(`/api/properties/${id}`, {
        method: 'PUT',
        body: JSON.stringify(input)
      }),
    remove: (id: string) => request<{ message: string }>(`/api/properties/${id}`, { method: 'DELETE' })
  },
  units: {
    list: () => request<Unit[]>('/api/units'),
    byProperty: (propertyId: string) =>
      request<Unit[]>(`/api/units/property/${propertyId}`),
    create: (input: CreateUnitInput) =>
      request<Unit>('/api/units', { method: 'POST', body: JSON.stringify(input) }),
    update: (
      id: string,
      input: Partial<{ unitNumber: string; floor: number | null; rentAmount: number; status: UnitStatus }>
    ) => request<Unit>(`/api/units/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<{ message: string }>(`/api/units/${id}`, { method: 'DELETE' })
  },
  users: {
    list: () => request<User[]>('/api/users'),
    create: (input: CreateUserInput) =>
      request<User>('/api/users', { method: 'POST', body: JSON.stringify(input) })
  },
  leases: {
    list: () => request<Lease[]>('/api/leases'),
    create: (input: CreateLeaseInput) =>
      request<Lease>('/api/leases', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, status: LeaseStatus) =>
      request<Lease>(`/api/leases/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status })
      })
  },
  payments: {
    list: () => request<Payment[]>('/api/payments'),
    byTenant: (tenantId: string) => request<Payment[]>(`/api/payments/tenant/${tenantId}`),
    create: (input: CreatePaymentInput) =>
      request<Payment>('/api/payments', { method: 'POST', body: JSON.stringify(input) }),
    verify: (id: string, status: 'VERIFIED' | 'REJECTED') =>
      request<Payment>(`/api/payments/${id}/verify`, {
        method: 'PUT',
        body: JSON.stringify({ status })
      })
  },
  maintenance: {
    list: () => request<MaintenanceRequest[]>('/api/maintenance'),
    create: (input: CreateMaintenanceInput) =>
      request<MaintenanceRequest>('/api/maintenance', {
        method: 'POST',
        body: JSON.stringify(input)
      }),
    update: (id: string, status: MaintenanceStatus) =>
      request<MaintenanceRequest>(`/api/maintenance/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status })
      })
  },
  notifications: {
    list: () => request<Notification[]>('/api/notifications'),
    runReminders: () =>
      request<ReminderRunResult>('/api/notifications/run-reminders', { method: 'POST' })
  },
  reports: {
    summary: (ownerId?: string) =>
      request<ReportSummary>(`/api/reports/summary${ownerId ? `?ownerId=${ownerId}` : ''}`)
  }
}
