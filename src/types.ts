export type Role = 'ADMIN' | 'HR' | 'PM' | 'TEAM_LEAD' | 'EMPLOYEE' | 'INTERN';

export type EmploymentStatus = 'ACTIVE' | 'RESIGNED' | 'TERMINATED' | 'ON_LEAVE';

export interface PayrollAdjustment {
  id: string;
  type: 'BONUS' | 'DEDUCTION' | 'ADVANCE' | 'COMMISSION' | 'PAYMENT';
  amount: number;
  currency?: 'BDT' | 'USD';
  reason: string;
  note?: string; // alias for reason
  date?: string;
  createdAt?: string;
  month?: string;
  addedBy?: string;
  paidVia?: string;
}

export interface PerformanceEntry {
  date: string;
  change: number;
  reason: string;
  addedBy?: string;
}

export interface OffboardingDetails {
  exitDate?: string;
  reason?: string;
  notes?: string;
  terminatedBy?: string;
  type?: 'RESIGNED' | 'TERMINATED' | 'CONTRACT_END';
}

export interface Employee {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  employeeNumber: string;
  employeeId?: string; // alias for employeeNumber
  designation: string;
  department: string;
  membershipRoles: string[];
  phone?: string;
  nid?: string;
  personalEmail?: string;
  bloodGroup?: string;
  salary: number;
  grossSalary?: number; // alias for salary in finance context
  joiningDate: string;
  address?: string;
  location?: string;
  avatar?: string;
  points: number;
  leaveBalance: number;
  sickLeaveBalance: number;
  casualLeaveBalance: number;
  status: EmploymentStatus;
  payrollAdjustments: PayrollAdjustment[];
  performanceHistory: PerformanceEntry[];
  passwordHistory: string[];
  offboardingDetails?: OffboardingDetails;
}

export type LateSeverity = 'NONE' | 'LATE_25' | 'LATE_50' | 'LATE_75' | 'UNPAID';

export type DayState = 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE' | 'HOLIDAY' | 'WEEKEND' | 'WEEKEND_PENDING' | 'HALF_DAY';

export interface BreakEntry {
  start: string;
  end?: string;
  durationMinutes?: number;
}

export interface AuditLogEntry {
  timestamp: string;
  action: string;
  performedBy?: string;
  device?: string;
  policyApplied?: string;
  details?: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  checkInTime?: string;
  checkOutTime?: string;
  // Legacy aliases
  checkIn?: string;
  checkOut?: string;
  status: DayState;
  lateSeverity: LateSeverity;
  latePenalty: number;
  lateMinutes?: number;
  points?: number;
  totalWorkMinutes: number;
  totalBreakMinutes: number;
  breakHistory: BreakEntry[];
  notes?: string;
  isWeekend?: boolean;
  isHoliday?: boolean;
  isOvertime?: boolean;
  overtimeApprovals?: { hr?: boolean; admin?: boolean };
  overtimeStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  overtimeMinutes?: number;
  flaggedForReview?: boolean;
  adjustmentRequested?: boolean;
  appealReason?: string;
  proposedCheckOutTime?: string;
  earlyReason?: string;
  auditTrail: AuditLogEntry[];
  appeal?: {
    reason: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    requestedStatus?: string;
  };
}

export type LeaveType = 'PAID' | 'SICK' | 'CASUAL' | 'URGENT' | 'UNPAID';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type UrgencyLevel = 'NORMAL' | 'URGENT' | 'EMERGENCY';

export interface DateRange {
  start: string;
  end: string;
  type?: 'FULL' | 'HALF';
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  leaveType: LeaveType;
  type?: LeaveType; // alias for leaveType
  urgency: UrgencyLevel;
  dateRanges: DateRange[];
  totalDays: number;
  reason: string;
  urgencyNote?: string;
  attachmentUrl?: string;
  status: LeaveStatus;
  submittedAt: string;
  requestedAt?: string; // alias for submittedAt
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  adminNote?: string; // alias for reviewNotes
  // Legacy date fields
  startDate?: string;
  endDate?: string;
  dates?: string[];
}

export interface Holiday {
  id: string;
  name: string;
  date: string;
  endDate?: string;
  type: 'NATIONAL' | 'RELIGIOUS' | 'INTERNATIONAL' | 'INTERNAL';
  isEstimated?: boolean;
}

export interface PolicyConfig {
  shiftStartHour: number;
  shiftStartMinute: number;
  lateGraceMinutes: number;
  workingDaysPerMonth: number;
  paidLeavePerYear: number;
  sickLeavePerYear: number;
  casualLeavePerYear: number;
  urgentLeaveLeadDays: number;
  maxBreakMinutes: number;
  overtimeThresholdMinutes: number;
  pointsOnTime: number;
  pointsLate25: number;
  pointsLate50: number;
  pointsLate75: number;
  pointsUnpaid: number;
  pointsAbsent: number;
  pointsLeaveApproved: number;
  pointsBreakExceeded: number;
  pointsOvertime: number;
  customRules: string[];
  holidays: Holiday[];
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  postedBy: string;
  postedAt: string;
  expirationDate?: string;
  isPinned?: boolean;
  audience?: 'ALL' | 'ADMIN' | 'HR' | 'EMPLOYEE';
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'INFO' | 'WARNING' | 'ERROR' | 'SUCCESS' | 'ACTION_REQUIRED';
  recipientId?: string;
  recipientRole?: string;
  senderId?: string;
  senderName?: string;
  isRead?: boolean;
  createdAt: string;
  requiresAction?: boolean;
  actionLabel?: string;
  actionTarget?: string;
  isGlobal?: boolean;
}

export interface ProfileUpdateRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  field: string;
  currentValue?: string;
  requestedValue: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface Client {
  id: string;
  name: string;
  monthlyRetainer?: number;
  currency?: 'USD' | 'BDT';
  status?: 'ACTIVE' | 'INACTIVE';
  billingCycle?: string;
  contactEmail?: string;
  country?: string;
  notes?: string;
}

export interface Transaction {
  id: string;
  date: string;
  entity?: string;
  description: string;
  category?: string;
  type: 'INFLOW' | 'OUTFLOW' | 'INCOME' | 'EXPENSE';
  amount: number;
  currency?: 'USD' | 'BDT';
  fundSource?: string;
  clientId?: string;
  employeeId?: string;
  addedBy?: string;
  balance?: number;
  notes?: string;
}

export interface PayrollEntry {
  id: string;
  employeeId: string;
  employeeName: string;
  month: string;
  baseSalary: number;
  deductions: number;
  bonuses: number;
  commissions: number;
  previousDue: number;
  manualAdjustment: number;
  finalPayout: number;
  currency: 'BDT' | 'USD';
  status: 'PENDING' | 'PROCESSING' | 'PAID' | 'HOLD';
  paymentDate?: string;
  paymentMethod?: string;
  notes?: string;
}

export interface SystemSettings {
  policyConfig: PolicyConfig;
  updatedAt?: string;
  updatedBy?: string;
}
