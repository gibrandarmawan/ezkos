export type Role = 'OWNER' | 'MANAGER' | 'TENANT'
export type UnitStatus = 'VACANT' | 'OCCUPIED' | 'UNDER_MAINTENANCE'
export type LeaseStatus = 'ACTIVE' | 'EXPIRED' | 'TERMINATED'
export type PaymentStatus = 'PENDING' | 'VERIFIED' | 'REJECTED'
export type MaintenanceStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'
export type Priority = 'LOW' | 'MEDIUM' | 'URGENT'
export type NotificationStatus = 'SCHEDULED' | 'SENT' | 'FAILED'

export interface User {
  id: string
  name: string
  phone: string
  waPhone: string | null
  email?: string | null
  role: Role
  createdAt: string
}

/** The signed-in dashboard account (owner or manager). */
export interface AuthUser {
  id: string
  name: string
  email: string | null
  role: Exclude<Role, 'TENANT'>
}

export interface Property {
  id: string
  ownerId: string
  name: string
  address: string
  city: string
  totalUnits: number
  createdAt: string
  owner: Pick<User, 'id' | 'name' | 'phone'>
  units: Unit[]
}

export interface Unit {
  id: string
  propertyId: string
  unitNumber: string
  floor: number | null
  rentAmount: number
  status: UnitStatus
  property?: Pick<Property, 'id' | 'name' | 'city'>
  leases?: Lease[]
}

export interface Lease {
  id: string
  unitId: string
  tenantId: string
  startDate: string
  endDate: string
  monthlyRent: number
  status: LeaseStatus
  unit?: Unit
  tenant?: Pick<User, 'id' | 'name' | 'phone'>
  payments?: Payment[]
}

export interface Payment {
  id: string
  leaseId: string
  tenantId: string
  amount: number
  status: PaymentStatus
  proofUrl: string | null
  dueDate: string
  paidAt: string | null
  tenant?: Pick<User, 'id' | 'name' | 'phone'>
  lease?: Lease
}

export interface MaintenanceRequest {
  id: string
  unitId: string
  tenantId: string
  category: string
  description: string
  priority: Priority
  status: MaintenanceStatus
  createdAt: string
  resolvedAt: string | null
  unit?: Unit & { property?: Pick<Property, 'id' | 'name'> }
  tenant?: Pick<User, 'id' | 'name' | 'phone'>
}

export interface Notification {
  id: string
  userId: string
  type: string
  message: string
  status: NotificationStatus
  scheduledAt: string
  sentAt: string | null
  user?: Pick<User, 'id' | 'name' | 'role'>
}

export interface ReportSummary {
  month: string
  revenue: number
  expected: number
  outstanding: number
  totalUnits: number
  occupied: number
  vacant: number
  underMaintenance: number
  occupancyRate: number
  pendingPayments: number
  proofsToVerify: number
  openTickets: number
  tenantCount: number
  activeLeases: number
}

export interface ReminderRunResult {
  reminders: {
    checkedLeases: number
    createdPayments: number
    queuedReminders: number
  }
  dispatch: {
    processed: number
    sent: number
    failed: number
  }
}
