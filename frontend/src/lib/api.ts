import type {
  Lease,
  MaintenanceRequest,
  Payment,
  Property,
  Unit,
  User,
} from '../types'

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api'

class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    ...options,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`)
  }
  return data as T
}

export interface Session {
  id: string
  name: string
  phone: string
  role: 'OWNER' | 'MANAGER'
}

export const api = {
  auth: {
    login: (phone: string, password: string) =>
      request<Session>('/auth/login', { method: 'POST', body: JSON.stringify({ phone, password }) }),
    logout: () => request<{ message: string }>('/auth/logout', { method: 'POST' }),
    me: () => request<Session>('/auth/me'),
  },
  users: {
    list: () => request<User[]>('/users'),
    create: (body: Partial<User>) =>
      request<User>('/users', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: Partial<User>) =>
      request<User>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    bulkCreate: (users: Partial<User>[]) =>
      request<{ created: User[]; failed: { row: number; name: string; phone: string; error: string }[] }>(
        '/users/bulk',
        { method: 'POST', body: JSON.stringify({ users }) },
      ),
  },
  properties: {
    list: () => request<Property[]>('/properties'),
    get: (id: string) => request<Property>(`/properties/${id}`),
    create: (body: Partial<Property>) =>
      request<Property>('/properties', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: Partial<Property>) =>
      request<Property>(`/properties/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    remove: (id: string) => request<{ message: string }>(`/properties/${id}`, { method: 'DELETE' }),
  },
  units: {
    listByProperty: (propertyId: string) => request<Unit[]>(`/units/property/${propertyId}`),
    create: (body: Partial<Unit>) =>
      request<Unit>('/units', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: Partial<Unit>) =>
      request<Unit>(`/units/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    remove: (id: string) => request<{ message: string }>(`/units/${id}`, { method: 'DELETE' }),
  },
  leases: {
    list: () => request<Lease[]>('/leases'),
    get: (id: string) => request<Lease>(`/leases/${id}`),
    create: (body: Partial<Lease>) =>
      request<Lease>('/leases', { method: 'POST', body: JSON.stringify(body) }),
    updateStatus: (id: string, status: Lease['status']) =>
      request<Lease>(`/leases/${id}`, { method: 'PUT', body: JSON.stringify({ status }) }),
  },
  payments: {
    list: () => request<Payment[]>('/payments'),
    listByTenant: (tenantId: string) => request<Payment[]>(`/payments/tenant/${tenantId}`),
    create: (body: Partial<Payment>) =>
      request<Payment>('/payments', { method: 'POST', body: JSON.stringify(body) }),
    verify: (id: string, status: 'VERIFIED' | 'REJECTED', proofUrl?: string | null) =>
      request<Payment>(`/payments/${id}/verify`, {
        method: 'PUT',
        body: JSON.stringify({ status, proofUrl }),
      }),
  },
  maintenance: {
    list: () => request<MaintenanceRequest[]>('/maintenance'),
    get: (id: string) => request<MaintenanceRequest>(`/maintenance/${id}`),
    create: (body: Partial<MaintenanceRequest>) =>
      request<MaintenanceRequest>('/maintenance', { method: 'POST', body: JSON.stringify(body) }),
    updateStatus: (id: string, status: MaintenanceRequest['status']) =>
      request<MaintenanceRequest>(`/maintenance/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      }),
  },
}

export { ApiError }
