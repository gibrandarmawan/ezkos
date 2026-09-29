export type Role = 'OWNER' | 'MANAGER' | 'TENANT'
export type UnitStatus = 'VACANT' | 'OCCUPIED' | 'UNDER_MAINTENANCE'
export type LeaseStatus = 'ACTIVE' | 'EXPIRED' | 'TERMINATED'
export type PaymentStatus = 'PENDING' | 'VERIFIED' | 'REJECTED'
export type MaintenanceStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'
export type Priority = 'LOW' | 'MEDIUM' | 'URGENT'

export interface UserSummary {
  id: string
  name: string
  phone: string
}

export interface User extends UserSummary {
  waPhone: string | null
  role: Role
  createdAt: string
}

export interface Property {
  id: string
  ownerId: string
  name: string
  address: string
  city: string
  totalUnits: number
  description: string | null
  logoColor: string | null
  bankName: string | null
  bankAccountNumber: string | null
  bankAccountName: string | null
  createdAt: string
  owner?: UserSummary
  units?: Unit[]
}

export interface Unit {
  id: string
  propertyId: string
  unitNumber: string
  floor: number | null
  rentAmount: number
  status: UnitStatus
  leases?: Lease[]
  property?: Property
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
  tenant?: UserSummary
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
  tenant?: UserSummary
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
  unit?: Unit
  tenant?: UserSummary
}
