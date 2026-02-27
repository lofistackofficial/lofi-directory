import { createClient as supabaseCreateClient, SupabaseClient } from '@supabase/supabase-js';
import {
  Employee, AttendanceRecord, LeaveRequest, Notification,
  Transaction, Client, PayrollEntry, Announcement, ProfileUpdateRequest,
  SystemSettings, PolicyConfig
} from '../types';
import { DEFAULT_POLICY_CONFIG } from '../constants';

// Supabase configuration
const SUPABASE_URL = 'https://kbiqxfjigdaiyhriqxfu.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtiaXF4ZmppZ2RhaXlocmlxeGZ1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg5OTQwNzQsImV4cCI6MjA4NDU3MDA3NH0.5oAo04pmneJQKRSU0U3t6ZIAVtb82eaHvEajNMEPebY';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let supabase: any = null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getClient(): any {
  if (!supabase) {
    supabase = supabaseCreateClient(SUPABASE_URL, SUPABASE_KEY);
  }
  return supabase;
}

// ========================
// AUTHENTICATION
// ========================

export async function apiLogin(email: string, password: string): Promise<Employee | null> {
  const sb = getClient();

  // System accounts
  if (email === 'admin@lofistack.com' && password === 'admin+lofistack') {
    return {
      id: 'ADMIN_SYSTEM',
      name: 'System Administrator',
      email: 'admin@lofistack.com',
      password: 'admin+lofistack',
      role: 'ADMIN',
      employeeNumber: 'SYS001',
      designation: 'System Administrator',
      department: 'Administration',
      membershipRoles: ['CEO', 'Admin', 'Finance'],
      salary: 0,
      joiningDate: '2022-04-01',
      points: 0,
      leaveBalance: 0,
      sickLeaveBalance: 0,
      casualLeaveBalance: 0,
      status: 'ACTIVE',
      payrollAdjustments: [],
      performanceHistory: [],
      passwordHistory: ['admin+lofistack'],
    };
  }

  if (email === 'hr@lofistack.com' && password === 'hr+lofistack') {
    return {
      id: 'HR_SYSTEM',
      name: 'HR Department',
      email: 'hr@lofistack.com',
      password: 'hr+lofistack',
      role: 'HR',
      employeeNumber: 'SYS002',
      designation: 'Human Resources',
      department: 'HR',
      membershipRoles: ['HR', 'Admin'],
      salary: 0,
      joiningDate: '2022-04-01',
      points: 0,
      leaveBalance: 0,
      sickLeaveBalance: 0,
      casualLeaveBalance: 0,
      status: 'ACTIVE',
      payrollAdjustments: [],
      performanceHistory: [],
      passwordHistory: ['hr+lofistack'],
    };
  }

  // Look up employee
  const { data, error } = await sb
    .from('Employees')
    .select('*')
    .eq('email', email)
    .eq('password', password)
    .eq('status', 'ACTIVE')
    .single();

  if (error || !data) return null;
  return mapEmployee(data);
}

export async function fetchEmployeeById(id: string): Promise<Employee | null> {
  const sb = getClient();
  const { data, error } = await sb.from('Employees').select('*').eq('id', id).single();
  if (error || !data) return null;
  return mapEmployee(data);
}

export async function fetchAllEmployees(): Promise<Employee[]> {
  const sb = getClient();
  const { data, error } = await sb
    .from('Employees')
    .select('*')
    .order('name');
  if (error || !data) return [];
  return data.map(mapEmployee);
}

export async function createEmployee(emp: Partial<Employee>): Promise<Employee | null> {
  const sb = getClient();
  const { data, error } = await sb
    .from('Employees')
    .insert([unmapEmployee(emp)])
    .select()
    .single();
  if (error || !data) {
    console.error('Create employee error:', error);
    return null;
  }
  return mapEmployee(data);
}

export async function updateEmployee(id: string, updates: Partial<Employee>): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb
    .from('Employees')
    .update(unmapEmployee(updates))
    .eq('id', id);
  return !error;
}

// ========================
// ATTENDANCE
// ========================

export async function fetchAttendanceForEmployee(
  employeeId: string,
  startDate: string,
  endDate: string
): Promise<AttendanceRecord[]> {
  const sb = getClient();
  const { data, error } = await sb
    .from('Attendance')
    .select('*')
    .eq('employeeId', employeeId)
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date', { ascending: false });

  if (error) {
    console.error('Fetch attendance error:', error);
    return [];
  }
  return (data || []).map(mapAttendance);
}

export async function fetchAllAttendance(
  startDate: string,
  endDate: string
): Promise<AttendanceRecord[]> {
  const sb = getClient();
  const { data, error } = await sb
    .from('Attendance')
    .select('*')
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date', { ascending: false });

  if (error) {
    console.error('Fetch all attendance error:', error);
    return [];
  }

  const attendance = (data || []).map(mapAttendance);

  // Overlay leave records
  return await overlayLeaveRecords(attendance, startDate, endDate);
}

async function overlayLeaveRecords(
  attendance: AttendanceRecord[],
  startDate: string,
  endDate: string
): Promise<AttendanceRecord[]> {
  const sb = getClient();
  const { data: leaveData } = await sb
    .from('LeaveRequests')
    .select('*')
    .eq('status', 'APPROVED')
    .or(`submittedAt.gte.${startDate},submittedAt.lte.${endDate}`);

  if (!leaveData || leaveData.length === 0) return attendance;

  // Build leave lookup
  const leaveMap = new Map<string, string>(); // key: employeeId_date, value: status
  for (const leave of leaveData) {
    const ranges = leave.dateRanges || [];
    for (const range of ranges) {
      const start = new Date(range.start);
      const end = new Date(range.end || range.start);
      const current = new Date(start);
      while (current <= end) {
        const dateStr = current.toISOString().split('T')[0];
        const key = `${leave.employeeId}_${dateStr}`;
        leaveMap.set(key, range.type === 'HALF' ? 'HALF_DAY' : 'LEAVE');
        current.setDate(current.getDate() + 1);
      }
    }
  }

  return attendance.map(record => {
    const key = `${record.employeeId}_${record.date}`;
    const leaveStatus = leaveMap.get(key);
    if (leaveStatus) {
      return {
        ...record,
        status: leaveStatus as AttendanceRecord['status'],
        // Preserve physical scan data
        checkInTime: record.checkInTime,
        checkOutTime: record.checkOutTime,
      };
    }
    return record;
  });
}

export async function upsertAttendance(record: Partial<AttendanceRecord>): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb
    .from('Attendance')
    .upsert([unmapAttendance(record)], { onConflict: 'id' });

  if (error) {
    console.error('Upsert attendance error:', error);
    // Try a reduced payload if column mismatch
    try {
      const reduced = {
        id: record.id,
        employeeId: record.employeeId,
        date: record.date,
        checkInTime: record.checkInTime,
        checkOutTime: record.checkOutTime,
        status: record.status || 'PRESENT',
        lateSeverity: record.lateSeverity || 'NONE',
        latePenalty: record.latePenalty || 0,
        totalWorkMinutes: record.totalWorkMinutes || 0,
        totalBreakMinutes: record.totalBreakMinutes || 0,
        notes: record.notes,
      };
      const { error: e2 } = await sb.from('Attendance').upsert([reduced], { onConflict: 'id' });
      return !e2;
    } catch {
      return false;
    }
  }
  return true;
}

export async function deleteAttendance(id: string): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb.from('Attendance').delete().eq('id', id);
  return !error;
}

// ========================
// LEAVE REQUESTS
// ========================

export async function fetchLeaveRequests(employeeId?: string): Promise<LeaveRequest[]> {
  const sb = getClient();
  let query = sb.from('LeaveRequests').select('*').order('submittedAt', { ascending: false });
  if (employeeId) query = query.eq('employeeId', employeeId);
  const { data, error } = await query;
  if (error) return [];
  return (data || []).map(mapLeaveRequest);
}

export async function createLeaveRequest(req: Partial<LeaveRequest>): Promise<LeaveRequest | null> {
  const sb = getClient();
  const { data, error } = await sb
    .from('LeaveRequests')
    .insert([unmapLeaveRequest(req)])
    .select()
    .single();
  if (error || !data) {
    console.error('Create leave request error:', error);
    return null;
  }
  return mapLeaveRequest(data);
}

export async function updateLeaveRequest(id: string, updates: Partial<LeaveRequest>): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb
    .from('LeaveRequests')
    .update(unmapLeaveRequest(updates))
    .eq('id', id);
  return !error;
}

// ========================
// NOTIFICATIONS
// ========================

export async function fetchNotifications(userId: string, userRole: string): Promise<Notification[]> {
  const sb = getClient();
  const { data, error } = await sb
    .from('Notifications')
    .select('*')
    .or(`recipientId.eq.${userId},recipientRole.eq.${userRole},isGlobal.eq.true,recipientRole.eq.ADMIN,recipientRole.eq.HR`)
    .order('createdAt', { ascending: false })
    .limit(50);

  if (error) return [];
  return (data || []).map(mapNotification);
}

export async function createNotification(notif: Partial<Notification>): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb.from('Notifications').insert([{
    id: notif.id || `NOTIF_${Date.now()}`,
    title: notif.title,
    message: notif.message,
    type: notif.type || 'INFO',
    recipientId: notif.recipientId,
    recipientRole: notif.recipientRole,
    senderId: notif.senderId,
    senderName: notif.senderName,
    isRead: false,
    createdAt: notif.createdAt || new Date().toISOString(),
    requiresAction: notif.requiresAction || false,
    actionLabel: notif.actionLabel,
    actionTarget: notif.actionTarget,
    isGlobal: notif.isGlobal || false,
  }]);
  return !error;
}

export async function markNotificationRead(id: string): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb
    .from('Notifications')
    .update({ isRead: true })
    .eq('id', id);
  return !error;
}

// ========================
// ANNOUNCEMENTS
// ========================

export async function fetchAnnouncements(): Promise<Announcement[]> {
  const sb = getClient();
  const { data, error } = await sb
    .from('Announcements')
    .select('*')
    .order('postedAt', { ascending: false });
  if (error) return [];
  return (data || []).map(mapAnnouncement);
}

export async function createAnnouncement(ann: Partial<Announcement>): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb.from('Announcements').insert([{
    id: ann.id || `ANN_${Date.now()}`,
    title: ann.title,
    content: ann.content,
    postedBy: ann.postedBy,
    postedAt: ann.postedAt || new Date().toISOString(),
    expirationDate: ann.expirationDate,
    isPinned: ann.isPinned || false,
    audience: ann.audience || 'ALL',
  }]);
  return !error;
}

export async function updateAnnouncement(id: string, updates: Partial<Announcement>): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb.from('Announcements').update(updates).eq('id', id);
  return !error;
}

export async function deleteAnnouncement(id: string): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb.from('Announcements').delete().eq('id', id);
  return !error;
}

// ========================
// FINANCE
// ========================

export async function fetchClients(): Promise<Client[]> {
  const sb = getClient();
  const { data, error } = await sb.from('Clients').select('*').order('name');
  if (error) return [];
  return (data || []).map(mapClient);
}

export async function createClient(client: Partial<Client>): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb.from('Clients').insert([{
    id: client.id || `CLIENT_${Date.now()}`,
    name: client.name,
    monthlyRetainer: client.monthlyRetainer || 0,
    currency: client.currency || 'USD',
    status: client.status || 'ACTIVE',
    billingCycle: client.billingCycle,
    notes: client.notes,
  }]);
  return !error;
}

export async function fetchTransactions(startDate?: string, endDate?: string): Promise<Transaction[]> {
  const sb = getClient();
  let query = sb.from('Transactions').select('*').order('date', { ascending: false });
  if (startDate) query = query.gte('date', startDate);
  if (endDate) query = query.lte('date', endDate);
  const { data, error } = await query;
  if (error) return [];
  return (data || []).map(mapTransaction);
}

export async function createTransaction(txn: Partial<Transaction>): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb.from('Transactions').insert([{
    id: txn.id || `TXN_${Date.now()}`,
    date: txn.date || new Date().toISOString().split('T')[0],
    entity: txn.entity,
    description: txn.description,
    category: txn.category,
    type: txn.type || 'INFLOW',
    amount: Number(txn.amount) || 0,
    currency: txn.currency || 'BDT',
    fundSource: txn.fundSource,
    clientId: txn.clientId,
    employeeId: txn.employeeId,
    notes: txn.notes,
  }]);
  if (error) {
    console.error('Create transaction error:', error);
    return false;
  }
  return true;
}

export async function fetchPayrollEntries(month?: string): Promise<PayrollEntry[]> {
  const sb = getClient();
  let query = sb.from('Payroll').select('*').order('employeeName');
  if (month) query = query.eq('month', month);
  const { data, error } = await query;
  if (error) return [];
  return (data || []).map(mapPayroll);
}

export async function upsertPayrollEntry(entry: Partial<PayrollEntry>): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb.from('Payroll').upsert([{
    id: entry.id,
    employeeId: entry.employeeId,
    employeeName: entry.employeeName,
    month: entry.month,
    baseSalary: Number(entry.baseSalary) || 0,
    deductions: Number(entry.deductions) || 0,
    bonuses: Number(entry.bonuses) || 0,
    commissions: Number(entry.commissions) || 0,
    previousDue: Number(entry.previousDue) || 0,
    manualAdjustment: Number(entry.manualAdjustment) || 0,
    finalPayout: Number(entry.finalPayout) || 0,
    currency: entry.currency || 'BDT',
    status: entry.status || 'PENDING',
    paymentDate: entry.paymentDate,
    paymentMethod: entry.paymentMethod,
    notes: entry.notes,
  }], { onConflict: 'id' });
  return !error;
}

// ========================
// PROFILE REQUESTS
// ========================

export async function fetchProfileRequests(employeeId?: string): Promise<ProfileUpdateRequest[]> {
  const sb = getClient();
  let query = sb.from('ProfileRequests').select('*').order('submittedAt', { ascending: false });
  if (employeeId) query = query.eq('employeeId', employeeId);
  const { data, error } = await query;
  if (error) return [];
  return data || [];
}

export async function createProfileRequest(req: Partial<ProfileUpdateRequest>): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb.from('ProfileRequests').insert([{
    id: req.id || `PR_${Date.now()}`,
    employeeId: req.employeeId,
    employeeName: req.employeeName,
    field: req.field,
    currentValue: req.currentValue,
    requestedValue: req.requestedValue,
    reason: req.reason,
    status: 'PENDING',
    submittedAt: new Date().toISOString(),
  }]);
  return !error;
}

export async function updateProfileRequest(id: string, updates: Partial<ProfileUpdateRequest>): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb.from('ProfileRequests').update(updates).eq('id', id);
  return !error;
}

// ========================
// POLICY / SETTINGS
// ========================

export async function fetchPolicyConfig(): Promise<PolicyConfig> {
  const sb = getClient();
  const { data, error } = await sb
    .from('SystemSettings')
    .select('*')
    .eq('id', 'POLICY')
    .single();

  if (error || !data) return DEFAULT_POLICY_CONFIG;

  try {
    const config = typeof data.policyConfig === 'string'
      ? JSON.parse(data.policyConfig)
      : data.policyConfig;
    return { ...DEFAULT_POLICY_CONFIG, ...config };
  } catch {
    return DEFAULT_POLICY_CONFIG;
  }
}

export async function savePolicyConfig(config: PolicyConfig): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb
    .from('SystemSettings')
    .upsert([{
      id: 'POLICY',
      policyConfig: config,
      updatedAt: new Date().toISOString(),
    }], { onConflict: 'id' });
  return !error;
}

// ========================
// REAL-TIME SUBSCRIPTION
// ========================

export function subscribeToChanges(
  tables: string[],
  callback: () => void
): (() => void) {
  const sb = getClient();
  const channels = tables.map(table => {
    return sb
      .channel(`public:${table}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, callback)
      .subscribe();
  });

  return () => {
    channels.forEach(channel => sb.removeChannel(channel));
  };
}

// ========================
// MAPPERS
// ========================

function mapEmployee(row: Record<string, unknown>): Employee {
  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    email: String(row.email || ''),
    password: String(row.password || ''),
    role: (row.role as Employee['role']) || 'EMPLOYEE',
    employeeNumber: String(row.employeeNumber || row.employee_number || ''),
    designation: String(row.designation || ''),
    department: String(row.department || ''),
    membershipRoles: Array.isArray(row.membershipRoles) ? row.membershipRoles as string[]
      : (typeof row.membershipRoles === 'string' ? row.membershipRoles.split(',').map((s: string) => s.trim()) : []),
    phone: row.phone ? String(row.phone) : undefined,
    nid: row.nid ? String(row.nid) : undefined,
    personalEmail: row.personalEmail ? String(row.personalEmail) : undefined,
    bloodGroup: row.bloodGroup ? String(row.bloodGroup) : undefined,
    salary: Number(row.salary) || 0,
    joiningDate: String(row.joiningDate || row.joining_date || ''),
    address: row.address ? String(row.address) : undefined,
    avatar: row.avatar ? String(row.avatar) : undefined,
    points: Number(row.points) || 0,
    leaveBalance: Number(row.leaveBalance) || 10,
    sickLeaveBalance: Number(row.sickLeaveBalance) || 14,
    casualLeaveBalance: Number(row.casualLeaveBalance) || 5,
    status: (row.status as Employee['status']) || 'ACTIVE',
    payrollAdjustments: parseJSON(row.payrollAdjustments, []),
    performanceHistory: parseJSON(row.performanceHistory, []),
    passwordHistory: parseJSON(row.passwordHistory, []),
    offboardingDetails: parseJSON(row.offboardingDetails, undefined),
  };
}

function unmapEmployee(emp: Partial<Employee>): Record<string, unknown> {
  const obj: Record<string, unknown> = {};
  if (emp.id !== undefined) obj.id = emp.id;
  if (emp.name !== undefined) obj.name = emp.name;
  if (emp.email !== undefined) obj.email = emp.email;
  if (emp.password !== undefined) obj.password = emp.password;
  if (emp.role !== undefined) obj.role = emp.role;
  if (emp.employeeNumber !== undefined) obj.employeeNumber = emp.employeeNumber;
  if (emp.designation !== undefined) obj.designation = emp.designation;
  if (emp.department !== undefined) obj.department = emp.department;
  if (emp.membershipRoles !== undefined) obj.membershipRoles = emp.membershipRoles;
  if (emp.phone !== undefined) obj.phone = emp.phone;
  if (emp.nid !== undefined) obj.nid = emp.nid;
  if (emp.personalEmail !== undefined) obj.personalEmail = emp.personalEmail;
  if (emp.salary !== undefined) obj.salary = emp.salary;
  if (emp.joiningDate !== undefined) obj.joiningDate = emp.joiningDate;
  if (emp.address !== undefined) obj.address = emp.address;
  if (emp.avatar !== undefined) obj.avatar = emp.avatar;
  if (emp.points !== undefined) obj.points = emp.points;
  if (emp.leaveBalance !== undefined) obj.leaveBalance = emp.leaveBalance;
  if (emp.sickLeaveBalance !== undefined) obj.sickLeaveBalance = emp.sickLeaveBalance;
  if (emp.casualLeaveBalance !== undefined) obj.casualLeaveBalance = emp.casualLeaveBalance;
  if (emp.status !== undefined) obj.status = emp.status;
  if (emp.payrollAdjustments !== undefined) obj.payrollAdjustments = emp.payrollAdjustments;
  if (emp.performanceHistory !== undefined) obj.performanceHistory = emp.performanceHistory;
  if (emp.passwordHistory !== undefined) obj.passwordHistory = emp.passwordHistory;
  if (emp.offboardingDetails !== undefined) obj.offboardingDetails = emp.offboardingDetails;
  return obj;
}

function mapAttendance(row: Record<string, unknown>): AttendanceRecord {
  return {
    id: String(row.id || ''),
    employeeId: String(row.employeeId || ''),
    date: String(row.date || ''),
    checkInTime: row.checkInTime ? String(row.checkInTime) : undefined,
    checkOutTime: row.checkOutTime ? String(row.checkOutTime) : undefined,
    status: (row.status as AttendanceRecord['status']) || 'PRESENT',
    lateSeverity: (row.lateSeverity as AttendanceRecord['lateSeverity']) || 'NONE',
    latePenalty: Number(row.latePenalty) || 0,
    totalWorkMinutes: Number(row.totalWorkMinutes) || 0,
    totalBreakMinutes: Number(row.totalBreakMinutes) || 0,
    breakHistory: parseJSON(row.breakHistory, []),
    notes: row.notes ? String(row.notes) : undefined,
    isWeekend: Boolean(row.isWeekend),
    isHoliday: Boolean(row.isHoliday),
    isOvertime: Boolean(row.isOvertime),
    overtimeApprovals: parseJSON(row.overtimeApprovals, {}),
    flaggedForReview: Boolean(row.flaggedForReview),
    adjustmentRequested: Boolean(row.adjustmentRequested),
    appealReason: row.appealReason ? String(row.appealReason) : undefined,
    proposedCheckOutTime: row.proposedCheckOutTime ? String(row.proposedCheckOutTime) : undefined,
    earlyReason: row.earlyReason ? String(row.earlyReason) : undefined,
    auditTrail: parseJSON(row.auditTrail, []),
  };
}

function unmapAttendance(record: Partial<AttendanceRecord>): Record<string, unknown> {
  const obj: Record<string, unknown> = {};
  if (record.id !== undefined) obj.id = record.id;
  if (record.employeeId !== undefined) obj.employeeId = record.employeeId;
  if (record.date !== undefined) obj.date = record.date;
  if (record.checkInTime !== undefined) obj.checkInTime = record.checkInTime;
  if (record.checkOutTime !== undefined) obj.checkOutTime = record.checkOutTime;
  if (record.status !== undefined) obj.status = record.status;
  if (record.lateSeverity !== undefined) obj.lateSeverity = record.lateSeverity;
  if (record.latePenalty !== undefined) obj.latePenalty = record.latePenalty;
  if (record.totalWorkMinutes !== undefined) obj.totalWorkMinutes = record.totalWorkMinutes;
  if (record.totalBreakMinutes !== undefined) obj.totalBreakMinutes = record.totalBreakMinutes;
  if (record.breakHistory !== undefined) obj.breakHistory = record.breakHistory;
  if (record.notes !== undefined) obj.notes = record.notes;
  if (record.isWeekend !== undefined) obj.isWeekend = record.isWeekend;
  if (record.isHoliday !== undefined) obj.isHoliday = record.isHoliday;
  if (record.isOvertime !== undefined) obj.isOvertime = record.isOvertime;
  if (record.overtimeApprovals !== undefined) obj.overtimeApprovals = record.overtimeApprovals;
  if (record.flaggedForReview !== undefined) obj.flaggedForReview = record.flaggedForReview;
  if (record.adjustmentRequested !== undefined) obj.adjustmentRequested = record.adjustmentRequested;
  if (record.appealReason !== undefined) obj.appealReason = record.appealReason;
  if (record.proposedCheckOutTime !== undefined) obj.proposedCheckOutTime = record.proposedCheckOutTime;
  if (record.earlyReason !== undefined) obj.earlyReason = record.earlyReason;
  if (record.auditTrail !== undefined) obj.auditTrail = record.auditTrail;
  return obj;
}

function mapLeaveRequest(row: Record<string, unknown>): LeaveRequest {
  return {
    id: String(row.id || ''),
    employeeId: String(row.employeeId || ''),
    employeeName: String(row.employeeName || ''),
    leaveType: (row.leaveType as LeaveRequest['leaveType']) || 'PAID',
    urgency: (row.urgency as LeaveRequest['urgency']) || 'NORMAL',
    dateRanges: parseJSON(row.dateRanges, []),
    totalDays: Number(row.totalDays) || 0,
    reason: String(row.reason || ''),
    attachmentUrl: row.attachmentUrl ? String(row.attachmentUrl) : undefined,
    status: (row.status as LeaveRequest['status']) || 'PENDING',
    submittedAt: String(row.submittedAt || ''),
    reviewedBy: row.reviewedBy ? String(row.reviewedBy) : undefined,
    reviewedAt: row.reviewedAt ? String(row.reviewedAt) : undefined,
    reviewNotes: row.reviewNotes ? String(row.reviewNotes) : undefined,
  };
}

function unmapLeaveRequest(req: Partial<LeaveRequest>): Record<string, unknown> {
  return {
    id: req.id,
    employeeId: req.employeeId,
    employeeName: req.employeeName,
    leaveType: req.leaveType,
    urgency: req.urgency,
    dateRanges: req.dateRanges,
    totalDays: req.totalDays,
    reason: req.reason,
    attachmentUrl: req.attachmentUrl,
    status: req.status,
    submittedAt: req.submittedAt,
    reviewedBy: req.reviewedBy,
    reviewedAt: req.reviewedAt,
    reviewNotes: req.reviewNotes,
  };
}

function mapNotification(row: Record<string, unknown>): Notification {
  return {
    id: String(row.id || ''),
    title: String(row.title || ''),
    message: String(row.message || ''),
    type: (row.type as Notification['type']) || 'INFO',
    recipientId: row.recipientId ? String(row.recipientId) : undefined,
    recipientRole: row.recipientRole ? String(row.recipientRole) : undefined,
    senderId: row.senderId ? String(row.senderId) : undefined,
    senderName: row.senderName ? String(row.senderName) : undefined,
    isRead: Boolean(row.isRead),
    createdAt: String(row.createdAt || ''),
    requiresAction: Boolean(row.requiresAction),
    actionLabel: row.actionLabel ? String(row.actionLabel) : undefined,
    actionTarget: row.actionTarget ? String(row.actionTarget) : undefined,
    isGlobal: Boolean(row.isGlobal),
  };
}

function mapAnnouncement(row: Record<string, unknown>): Announcement {
  return {
    id: String(row.id || ''),
    title: String(row.title || ''),
    content: String(row.content || ''),
    postedBy: String(row.postedBy || ''),
    postedAt: String(row.postedAt || ''),
    expirationDate: row.expirationDate ? String(row.expirationDate) : undefined,
    isPinned: Boolean(row.isPinned),
    audience: (row.audience as Announcement['audience']) || 'ALL',
  };
}

function mapClient(row: Record<string, unknown>): Client {
  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    monthlyRetainer: Number(row.monthlyRetainer) || 0,
    currency: (row.currency as Client['currency']) || 'USD',
    status: (row.status as Client['status']) || 'ACTIVE',
    billingCycle: row.billingCycle ? String(row.billingCycle) : undefined,
    notes: row.notes ? String(row.notes) : undefined,
  };
}

function mapTransaction(row: Record<string, unknown>): Transaction {
  return {
    id: String(row.id || ''),
    date: String(row.date || ''),
    entity: String(row.entity || ''),
    description: String(row.description || ''),
    category: String(row.category || ''),
    type: (row.type as Transaction['type']) || 'INFLOW',
    amount: Number(row.amount) || 0,
    currency: (row.currency as Transaction['currency']) || 'BDT',
    fundSource: row.fundSource ? String(row.fundSource) : undefined,
    clientId: row.clientId ? String(row.clientId) : undefined,
    employeeId: row.employeeId ? String(row.employeeId) : undefined,
    notes: row.notes ? String(row.notes) : undefined,
  };
}

function mapPayroll(row: Record<string, unknown>): PayrollEntry {
  return {
    id: String(row.id || ''),
    employeeId: String(row.employeeId || ''),
    employeeName: String(row.employeeName || ''),
    month: String(row.month || ''),
    baseSalary: Number(row.baseSalary) || 0,
    deductions: Number(row.deductions) || 0,
    bonuses: Number(row.bonuses) || 0,
    commissions: Number(row.commissions) || 0,
    previousDue: Number(row.previousDue) || 0,
    manualAdjustment: Number(row.manualAdjustment) || 0,
    finalPayout: Number(row.finalPayout) || 0,
    currency: (row.currency as PayrollEntry['currency']) || 'BDT',
    status: (row.status as PayrollEntry['status']) || 'PENDING',
    paymentDate: row.paymentDate ? String(row.paymentDate) : undefined,
    paymentMethod: row.paymentMethod ? String(row.paymentMethod) : undefined,
    notes: row.notes ? String(row.notes) : undefined,
  };
}

function parseJSON<T>(value: unknown, defaultValue: T): T {
  if (value === null || value === undefined) return defaultValue;
  if (typeof value === 'object') return value as T;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T;
    } catch {
      return defaultValue;
    }
  }
  return defaultValue;
}
