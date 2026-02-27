import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GlobalErrorBoundary } from './components/GlobalErrorBoundary';
import { Login } from './components/Login';
import { Sidebar } from './components/Sidebar';
import { CheckInWidget } from './components/CheckInWidget';
import { AttendanceLog } from './components/AttendanceLog';
import { LeaveModule } from './components/LeaveModule';
import { EmployeeDirectory } from './components/EmployeeDirectory';
import { ReportsView } from './components/ReportsView';
import { FinanceModule } from './components/FinanceModule';
import { AnnouncementsWidget } from './components/AnnouncementsWidget';
import { NotificationPanel } from './components/NotificationPanel';
import { PolicySettings } from './components/PolicySettings';
import { ApprovalsWidget } from './components/ApprovalsWidget';
import { MyProfile } from './components/MyProfile';
import {
  Employee, AttendanceRecord, LeaveRequest, Notification, Announcement,
  Transaction, Client, PayrollEntry, PolicyConfig, PayrollAdjustment
} from './types';
import {
  apiLogin, fetchEmployeeById, fetchAllEmployees, createEmployee, updateEmployee,
  fetchAllAttendance, upsertAttendance, deleteAttendance,
  fetchLeaveRequests, createLeaveRequest, updateLeaveRequest,
  fetchNotifications, createNotification, markNotificationRead,
  fetchAnnouncements, createAnnouncement, updateAnnouncement, deleteAnnouncement,
  fetchClients, fetchTransactions, createTransaction,
  fetchPayrollEntries,
  fetchPolicyConfig, savePolicyConfig,
  subscribeToChanges,
} from './services/api';
import { getDhakaShiftDate, getLateSeverity, calculateLateMinutes, getPenaltyMultiplier } from './utils/attendanceUtils';
import { DEFAULT_POLICY_CONFIG, SYSTEM_ACCOUNTS, OWNER_EMAILS } from './constants';

const SESSION_KEY = 'lofi_employee_id';
const ATTENDANCE_WINDOW_DAYS = 60;

function getDateRange() {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - ATTENDANCE_WINDOW_DAYS);
  return {
    start: start.toISOString().split('T')[0],
    end: end.toISOString().split('T')[0],
  };
}

export default function App() {
  // Auth state
  const [currentUser, setCurrentUser] = useState<Employee | null>(null);
  const [restoringSession, setRestoringSession] = useState(true);

  // Navigation
  const [activeView, setActiveView] = useState('dashboard');
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Data state
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [payrollEntries, setPayrollEntries] = useState<PayrollEntry[]>([]);
  const [policyConfig, setPolicyConfig] = useState<PolicyConfig>(DEFAULT_POLICY_CONFIG);

  // Loading state
  const [loading, setLoading] = useState(false);
  const [isConnected, setIsConnected] = useState(true);

  // Refs to avoid stale closures in subscriptions
  const userRef = useRef<Employee | null>(null);
  userRef.current = currentUser;

  // ========================
  // SESSION RESTORATION
  // ========================
  useEffect(() => {
    async function restoreSession() {
      const savedId = localStorage.getItem(SESSION_KEY);
      if (savedId) {
        // Handle system accounts
        if (savedId === 'ADMIN_SYSTEM') {
          const adminUser = await apiLogin('admin@lofistack.com', 'admin+lofistack');
          if (adminUser) {
            setCurrentUser(adminUser);
            await loadAllData(adminUser);
          }
        } else if (savedId === 'HR_SYSTEM') {
          const hrUser = await apiLogin('hr@lofistack.com', 'hr+lofistack');
          if (hrUser) {
            setCurrentUser(hrUser);
            await loadAllData(hrUser);
          }
        } else {
          const emp = await fetchEmployeeById(savedId);
          if (emp) {
            setCurrentUser(emp);
            await loadAllData(emp);
          }
        }
      }
      setRestoringSession(false);
    }
    restoreSession();
  }, []);

  // ========================
  // REAL-TIME SUBSCRIPTIONS
  // ========================
  useEffect(() => {
    if (!currentUser) return;

    const unsubscribe = subscribeToChanges(
      ['Attendance', 'LeaveRequests', 'Notifications', 'Announcements', 'Employees'],
      () => {
        const user = userRef.current;
        if (user) refreshData(user);
      }
    );

    return unsubscribe;
  }, [currentUser?.id]);

  // ========================
  // DATA LOADING
  // ========================
  async function loadAllData(user: Employee) {
    setLoading(true);
    const { start, end } = getDateRange();
    try {
      const [emps, att, leaves, notifs, anns, txns, cls, payroll, policy] = await Promise.all([
        fetchAllEmployees(),
        fetchAllAttendance(start, end),
        fetchLeaveRequests(),
        fetchNotifications(user.id, user.role),
        fetchAnnouncements(),
        fetchTransactions(),
        fetchClients(),
        fetchPayrollEntries(),
        fetchPolicyConfig(),
      ]);

      setEmployees(emps);
      setAttendanceRecords(att);
      setLeaveRequests(leaves);
      setNotifications(notifs);
      setAnnouncements(anns);
      setTransactions(txns);
      setClients(cls);
      setPayrollEntries(payroll);
      setPolicyConfig(policy);
      setIsConnected(true);
    } catch (err) {
      console.error('Data load error:', err);
      setIsConnected(false);
    } finally {
      setLoading(false);
    }
  }

  const refreshData = useCallback(async (user: Employee) => {
    const { start, end } = getDateRange();
    const [att, leaves, notifs] = await Promise.all([
      fetchAllAttendance(start, end),
      fetchLeaveRequests(),
      fetchNotifications(user.id, user.role),
    ]);
    setAttendanceRecords(att);
    setLeaveRequests(leaves);
    setNotifications(notifs);
  }, []);

  // ========================
  // AUTH HANDLERS
  // ========================
  function handleLogout() {
    localStorage.removeItem(SESSION_KEY);
    setCurrentUser(null);
    setEmployees([]);
    setAttendanceRecords([]);
    setLeaveRequests([]);
    setNotifications([]);
    setAnnouncements([]);
    setTransactions([]);
    setClients([]);
    setPayrollEntries([]);
    setActiveView('dashboard');
  }

  // ========================
  // ATTENDANCE HANDLERS
  // ========================
  async function handleCheckIn(time: Date, earlyReason?: string) {
    if (!currentUser) return;
    const shiftDate = getDhakaShiftDate(time);
    const recordId = `ATT_${currentUser.id}_${shiftDate}`;
    const lateMinutes = calculateLateMinutes(time.toISOString(), policyConfig.shiftStartHour, policyConfig.shiftStartMinute);
    const severity = getLateSeverity(lateMinutes, policyConfig.lateGraceMinutes);
    const penalty = getPenaltyMultiplier(severity);

    const isOwner = OWNER_EMAILS.includes(currentUser.email);
    const status: AttendanceRecord['status'] = isOwner ? 'PRESENT' : (severity === 'NONE' ? 'PRESENT' : 'LATE');

    const existing = attendanceRecords.find(r => r.id === recordId);
    const record: Partial<AttendanceRecord> = {
      id: recordId,
      employeeId: currentUser.id,
      date: shiftDate,
      checkInTime: time.toISOString(),
      status,
      lateSeverity: isOwner ? 'NONE' : severity,
      latePenalty: isOwner ? 0 : penalty,
      totalWorkMinutes: 0,
      totalBreakMinutes: 0,
      breakHistory: existing?.breakHistory || [],
      earlyReason,
      notes: earlyReason ? `Early check-in: ${earlyReason}` : undefined,
      auditTrail: [
        ...(existing?.auditTrail || []),
        {
          timestamp: time.toISOString(),
          action: 'CHECK_IN',
          performedBy: currentUser.email,
          policyApplied: `Shift ${policyConfig.shiftStartHour}:${String(policyConfig.shiftStartMinute).padStart(2, '0')} BST`,
        }
      ],
    };

    await upsertAttendance(record);

    // Send late notification
    if (severity !== 'NONE' && !isOwner) {
      await createNotification({
        id: `NOTIF_LATE_${recordId}`,
        title: 'Late Check-in',
        message: `${currentUser.name} checked in ${lateMinutes} minutes late (${severity})`,
        type: 'WARNING',
        recipientRole: 'HR',
        senderId: currentUser.id,
        senderName: currentUser.name,
        createdAt: new Date().toISOString(),
      });
    }

    const { start, end } = getDateRange();
    const updated = await fetchAllAttendance(start, end);
    setAttendanceRecords(updated);
  }

  async function handleCheckOut(time: Date) {
    if (!currentUser) return;
    const shiftDate = getDhakaShiftDate(time);
    const recordId = `ATT_${currentUser.id}_${shiftDate}`;
    const existing = attendanceRecords.find(r => r.id === recordId);
    if (!existing?.checkInTime) return;

    const workMs = time.getTime() - new Date(existing.checkInTime).getTime();
    const workMinutes = Math.floor(workMs / 60000);
    const breakMinutes = existing.totalBreakMinutes || 0;
    const netWorkMinutes = workMinutes - breakMinutes;

    const isOvertime = netWorkMinutes > policyConfig.overtimeThresholdMinutes;

    await upsertAttendance({
      ...existing,
      checkOutTime: time.toISOString(),
      totalWorkMinutes: netWorkMinutes,
      isOvertime,
      auditTrail: [
        ...(existing.auditTrail || []),
        {
          timestamp: time.toISOString(),
          action: 'CHECK_OUT',
          performedBy: currentUser.email,
          details: `Work: ${netWorkMinutes}m, Break: ${breakMinutes}m`,
        }
      ],
    });

    if (isOvertime) {
      await createNotification({
        id: `NOTIF_OT_${recordId}`,
        title: 'Overtime Alert',
        message: `${currentUser.name} worked overtime: ${Math.floor(netWorkMinutes / 60)}h ${netWorkMinutes % 60}m`,
        type: 'INFO',
        recipientRole: 'HR',
        createdAt: new Date().toISOString(),
        requiresAction: true,
      });
    }

    const { start, end } = getDateRange();
    const updated = await fetchAllAttendance(start, end);
    setAttendanceRecords(updated);
  }

  async function handleStartBreak() {
    if (!currentUser) return;
    const shiftDate = getDhakaShiftDate();
    const recordId = `ATT_${currentUser.id}_${shiftDate}`;
    const existing = attendanceRecords.find(r => r.id === recordId);
    if (!existing?.checkInTime || existing.checkOutTime) return;

    const now = new Date().toISOString();
    const updatedBreaks = [
      ...(existing.breakHistory || []),
      { start: now },
    ];

    await upsertAttendance({
      ...existing,
      breakHistory: updatedBreaks,
      auditTrail: [
        ...(existing.auditTrail || []),
        { timestamp: now, action: 'BREAK_START', performedBy: currentUser.email },
      ],
    });

    const { start, end } = getDateRange();
    const updated = await fetchAllAttendance(start, end);
    setAttendanceRecords(updated);
  }

  async function handleEndBreak() {
    if (!currentUser) return;
    const shiftDate = getDhakaShiftDate();
    const recordId = `ATT_${currentUser.id}_${shiftDate}`;
    const existing = attendanceRecords.find(r => r.id === recordId);
    if (!existing) return;

    const now = new Date();
    const breaks = [...(existing.breakHistory || [])];
    const openBreak = breaks.findIndex(b => b.start && !b.end);

    if (openBreak === -1) return;

    const breakStart = new Date(breaks[openBreak].start);
    const durationMinutes = Math.floor((now.getTime() - breakStart.getTime()) / 60000);
    breaks[openBreak] = { ...breaks[openBreak], end: now.toISOString(), durationMinutes };

    const totalBreakMinutes = breaks.reduce((sum, b) => sum + (b.durationMinutes || 0), 0);

    await upsertAttendance({
      ...existing,
      breakHistory: breaks,
      totalBreakMinutes,
      auditTrail: [
        ...(existing.auditTrail || []),
        { timestamp: now.toISOString(), action: 'BREAK_END', performedBy: currentUser.email, details: `Duration: ${durationMinutes}m` },
      ],
    });

    const { start, end } = getDateRange();
    const updated = await fetchAllAttendance(start, end);
    setAttendanceRecords(updated);
  }

  async function handleBreakExceeded(totalMinutes: number) {
    if (!currentUser) return;
    await createNotification({
      id: `NOTIF_BREAK_${currentUser.id}_${Date.now()}`,
      title: 'Break Limit Exceeded',
      message: `${currentUser.name} has exceeded the break limit (${totalMinutes}/${policyConfig.maxBreakMinutes} minutes)`,
      type: 'WARNING',
      recipientRole: 'HR',
      senderId: currentUser.id,
      senderName: currentUser.name,
      createdAt: new Date().toISOString(),
    });
    const notifs = await fetchNotifications(currentUser.id, currentUser.role);
    setNotifications(notifs);
  }

  async function handleOvertimeAlert(totalMinutes: number) {
    if (!currentUser) return;
    await createNotification({
      id: `NOTIF_OT_ALERT_${currentUser.id}_${Date.now()}`,
      title: 'Overtime in Progress',
      message: `${currentUser.name} has been working for ${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`,
      type: 'INFO',
      recipientRole: 'ADMIN',
      createdAt: new Date().toISOString(),
      requiresAction: true,
      actionLabel: 'Approve Overtime',
    });
    const notifs = await fetchNotifications(currentUser.id, currentUser.role);
    setNotifications(notifs);
  }

  async function handleMissedCheckout() {
    if (!currentUser) return;
    await createNotification({
      id: `NOTIF_MISSED_${currentUser.id}_${Date.now()}`,
      title: 'Missed Checkout Alert',
      message: `${currentUser.name} may have missed checkout (still checked in past 5 AM)`,
      type: 'WARNING',
      recipientRole: 'HR',
      createdAt: new Date().toISOString(),
    });
    const notifs = await fetchNotifications(currentUser.id, currentUser.role);
    setNotifications(notifs);
  }

  async function handleWeekendCheckIn(reason: string) {
    if (!currentUser) return;
    await createNotification({
      id: `NOTIF_WKND_${currentUser.id}_${Date.now()}`,
      title: 'Weekend Check-in',
      message: `${currentUser.name} is working on the weekend. Reason: ${reason}`,
      type: 'INFO',
      recipientRole: 'HR',
      createdAt: new Date().toISOString(),
    });
    const notifs = await fetchNotifications(currentUser.id, currentUser.role);
    setNotifications(notifs);
  }

  async function handleNoTasks() {
    if (!currentUser) return;
    await createNotification({
      id: `NOTIF_NOTASK_${currentUser.id}_${Date.now()}`,
      title: 'No Tasks Alert',
      message: `${currentUser.name} reported having no tasks assigned.`,
      type: 'ACTION_REQUIRED',
      recipientRole: 'PM',
      createdAt: new Date().toISOString(),
      requiresAction: true,
      actionLabel: 'Assign Tasks',
    });
    const notifs = await fetchNotifications(currentUser.id, currentUser.role);
    setNotifications(notifs);
  }

  // Attendance record management
  async function handleAddRecord(record: Partial<AttendanceRecord>) {
    await upsertAttendance(record);
    const { start, end } = getDateRange();
    const updated = await fetchAllAttendance(start, end);
    setAttendanceRecords(updated);
  }

  async function handleUpdateRecord(id: string, updates: Partial<AttendanceRecord>) {
    const existing = attendanceRecords.find(r => r.id === id);
    if (!existing) return;
    await upsertAttendance({ ...existing, ...updates });
    const { start, end } = getDateRange();
    const updated = await fetchAllAttendance(start, end);
    setAttendanceRecords(updated);
  }

  async function handleDeleteRecord(id: string) {
    await deleteAttendance(id);
    setAttendanceRecords(prev => prev.filter(r => r.id !== id));
  }

  async function handleApproveOvertime(id: string, role: 'hr' | 'admin', approved: boolean) {
    const existing = attendanceRecords.find(r => r.id === id);
    if (!existing) return;
    const approvals = { ...(existing.overtimeApprovals || {}), [role]: approved };
    await upsertAttendance({ ...existing, overtimeApprovals: approvals });
    const { start, end } = getDateRange();
    const updated = await fetchAllAttendance(start, end);
    setAttendanceRecords(updated);
  }

  async function handleAppeal(id: string, reason: string, proposedTime?: string) {
    const existing = attendanceRecords.find(r => r.id === id);
    if (!existing) return;
    await upsertAttendance({
      ...existing,
      appealReason: reason,
      proposedCheckOutTime: proposedTime,
      flaggedForReview: true,
      appeal: { reason, status: 'PENDING', requestedStatus: proposedTime ? 'PRESENT' : undefined },
      auditTrail: [
        ...(existing.auditTrail || []),
        {
          timestamp: new Date().toISOString(),
          action: 'APPEAL_SUBMITTED',
          performedBy: currentUser?.email || '',
          details: reason,
        }
      ],
    });

    if (currentUser) {
      await createNotification({
        id: `NOTIF_APPEAL_${id}_${Date.now()}`,
        title: 'Attendance Appeal',
        message: `${currentUser.name} submitted an appeal for ${existing.date}: ${reason}`,
        type: 'ACTION_REQUIRED',
        recipientRole: 'HR',
        requiresAction: true,
        createdAt: new Date().toISOString(),
      });
    }

    const { start, end } = getDateRange();
    const updated = await fetchAllAttendance(start, end);
    setAttendanceRecords(updated);
  }

  async function handleAdminAction(id: string, action: 'APPROVE' | 'REJECT', notes?: string) {
    const existing = attendanceRecords.find(r => r.id === id);
    if (!existing) return;
    const updates: Partial<AttendanceRecord> = {
      flaggedForReview: false,
      notes: notes || existing.notes,
      auditTrail: [
        ...(existing.auditTrail || []),
        {
          timestamp: new Date().toISOString(),
          action: `APPEAL_${action}`,
          performedBy: currentUser?.email || '',
          details: notes,
        }
      ],
    };
    if (action === 'APPROVE' && existing.appeal?.requestedStatus) {
      updates.status = existing.appeal.requestedStatus as AttendanceRecord['status'];
    }
    if (existing.appeal) {
      updates.appeal = { ...existing.appeal, status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED' };
    }
    await upsertAttendance({ ...existing, ...updates });
    const { start, end } = getDateRange();
    const updated = await fetchAllAttendance(start, end);
    setAttendanceRecords(updated);
  }

  // ========================
  // LEAVE HANDLERS
  // ========================
  async function handleSubmitLeave(req: Partial<LeaveRequest>) {
    if (!currentUser) return;
    const fullReq: Partial<LeaveRequest> = {
      ...req,
      id: `LR_${Date.now()}`,
      employeeId: currentUser.id,
      employeeName: currentUser.name,
      status: 'PENDING',
      submittedAt: new Date().toISOString(),
    };
    await createLeaveRequest(fullReq);

    await createNotification({
      id: `NOTIF_LEAVE_${fullReq.id}`,
      title: 'Leave Request Submitted',
      message: `${currentUser.name} submitted a ${req.leaveType} leave request for ${req.totalDays} day(s)`,
      type: 'ACTION_REQUIRED',
      recipientRole: 'HR',
      requiresAction: true,
      actionLabel: 'Review Request',
      createdAt: new Date().toISOString(),
    });

    const updated = await fetchLeaveRequests();
    setLeaveRequests(updated);
    const notifs = await fetchNotifications(currentUser.id, currentUser.role);
    setNotifications(notifs);
  }

  async function handleApproveLeave(id: string, notes?: string) {
    await updateLeaveRequest(id, {
      status: 'APPROVED',
      reviewedBy: currentUser?.email,
      reviewedAt: new Date().toISOString(),
      reviewNotes: notes,
    });

    const leave = leaveRequests.find(l => l.id === id);
    if (leave) {
      await createNotification({
        id: `NOTIF_LEAVE_APR_${id}`,
        title: 'Leave Request Approved',
        message: `Your ${leave.leaveType} leave request has been approved.${notes ? ` Note: ${notes}` : ''}`,
        type: 'SUCCESS',
        recipientId: leave.employeeId,
        createdAt: new Date().toISOString(),
      });
    }

    const updated = await fetchLeaveRequests();
    setLeaveRequests(updated);
    if (currentUser) {
      const notifs = await fetchNotifications(currentUser.id, currentUser.role);
      setNotifications(notifs);
    }
  }

  async function handleRejectLeave(id: string, notes?: string) {
    await updateLeaveRequest(id, {
      status: 'REJECTED',
      reviewedBy: currentUser?.email,
      reviewedAt: new Date().toISOString(),
      reviewNotes: notes,
    });

    const leave = leaveRequests.find(l => l.id === id);
    if (leave) {
      await createNotification({
        id: `NOTIF_LEAVE_REJ_${id}`,
        title: 'Leave Request Rejected',
        message: `Your ${leave.leaveType} leave request has been rejected.${notes ? ` Reason: ${notes}` : ''}`,
        type: 'WARNING',
        recipientId: leave.employeeId,
        createdAt: new Date().toISOString(),
      });
    }

    const updated = await fetchLeaveRequests();
    setLeaveRequests(updated);
    if (currentUser) {
      const notifs = await fetchNotifications(currentUser.id, currentUser.role);
      setNotifications(notifs);
    }
  }

  // Approvals widget handlers
  async function handleLeaveAction(id: string, action: 'APPROVED' | 'REJECTED', note?: string) {
    if (action === 'APPROVED') await handleApproveLeave(id, note);
    else await handleRejectLeave(id, note);
  }

  async function handleAttendanceAppeal(id: string, action: 'APPROVED' | 'REJECTED', note?: string) {
    await handleAdminAction(id, action as 'APPROVE' | 'REJECT', note);
  }

  // ========================
  // EMPLOYEE HANDLERS
  // ========================
  async function handleAddEmployee(emp: Partial<Employee>) {
    const created = await createEmployee(emp);
    if (created) {
      const updated = await fetchAllEmployees();
      setEmployees(updated);
    }
  }

  async function handleUpdateEmployee(id: string, updates: Partial<Employee>) {
    await updateEmployee(id, updates);
    const updated = await fetchAllEmployees();
    setEmployees(updated);
    // Update currentUser if needed
    if (currentUser && currentUser.id === id) {
      const refreshed = updated.find(e => e.id === id);
      if (refreshed) setCurrentUser(refreshed);
    }
  }

  async function handleSendPrivateNotification(employeeId: string, title: string, message: string) {
    if (!currentUser) return;
    await createNotification({
      id: `NOTIF_PRIV_${Date.now()}`,
      title,
      message,
      type: 'INFO',
      recipientId: employeeId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      createdAt: new Date().toISOString(),
    });
  }

  // ========================
  // NOTIFICATION HANDLERS
  // ========================
  async function handleMarkRead(id: string, actionTarget?: string) {
    await markNotificationRead(id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
    if (actionTarget) setActiveView(actionTarget);
    setShowNotifications(false);
  }

  // ========================
  // ANNOUNCEMENT HANDLERS
  // ========================
  async function handleAddAnnouncement(ann: Partial<Announcement>) {
    if (!currentUser) return;
    await createAnnouncement({
      ...ann,
      id: `ANN_${Date.now()}`,
      postedBy: currentUser.name,
      postedAt: new Date().toISOString(),
    });
    const updated = await fetchAnnouncements();
    setAnnouncements(updated);
  }

  async function handleEditAnnouncement(id: string, updates: Partial<Announcement>) {
    await updateAnnouncement(id, updates);
    const updated = await fetchAnnouncements();
    setAnnouncements(updated);
  }

  async function handleDeleteAnnouncement(id: string) {
    await deleteAnnouncement(id);
    setAnnouncements(prev => prev.filter(a => a.id !== id));
  }

  // ========================
  // FINANCE HANDLERS
  // ========================
  async function handleAddTransaction(tx: Omit<Transaction, 'id'>) {
    await createTransaction({ ...tx, id: `TXN_${Date.now()}` });
    const updated = await fetchTransactions();
    setTransactions(updated);
  }

  async function handleAddAdjustment(empId: string, adj: Omit<PayrollAdjustment, 'id'>) {
    const emp = employees.find(e => e.id === empId);
    if (!emp) return;
    const newAdj: PayrollAdjustment = {
      ...adj,
      id: `ADJ_${Date.now()}`,
      reason: adj.reason || adj.note || '',
    };
    const updatedAdjs = [...(emp.payrollAdjustments || []), newAdj];
    await updateEmployee(empId, { payrollAdjustments: updatedAdjs });
    const updated = await fetchAllEmployees();
    setEmployees(updated);
  }

  async function handleUpdateSalary(empId: string, salary: number) {
    await updateEmployee(empId, { salary });
    const updated = await fetchAllEmployees();
    setEmployees(updated);
  }

  // ========================
  // POLICY HANDLERS
  // ========================
  async function handleSavePolicy(config: PolicyConfig) {
    await savePolicyConfig(config);
    setPolicyConfig(config);
  }

  // ========================
  // PROFILE HANDLERS
  // ========================
  async function handlePasswordChange(employeeId: string, newPassword: string) {
    const emp = employees.find(e => e.id === employeeId);
    const history = emp?.passwordHistory || [];
    await updateEmployee(employeeId, {
      password: newPassword,
      passwordHistory: [...history, newPassword].slice(-5),
    });
    if (currentUser && currentUser.id === employeeId) {
      setCurrentUser(prev => prev ? { ...prev, password: newPassword } : null);
    }
  }

  async function handleProfileUpdate(employeeId: string, updates: Partial<Employee>) {
    await handleUpdateEmployee(employeeId, updates);
  }

  // ========================
  // DERIVED DATA
  // ========================
  const todayRecord = currentUser ? attendanceRecords.find(r => {
    return r.employeeId === currentUser.id && r.date === getDhakaShiftDate();
  }) : undefined;

  const unreadCount = notifications.filter(n => !n.isRead).length;
  const isSystemAccount = currentUser ? SYSTEM_ACCOUNTS.includes(currentUser.email) : false;
  const canEditPolicy = currentUser ? ['ADMIN', 'HR'].includes(currentUser.role) : false;

  // ========================
  // RENDER STATES
  // ========================
  if (restoringSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <div className="text-sm text-slate-500">Loading LofiStack OS...</div>
        </div>
      </div>
    );
  }

  async function handleLoginEmployee(employee: Employee) {
    localStorage.setItem(SESSION_KEY, employee.id);
    setCurrentUser(employee);
    await loadAllData(employee);
  }

  if (!currentUser) {
    return (
      <GlobalErrorBoundary>
        <Login onLogin={handleLoginEmployee} />
      </GlobalErrorBoundary>
    );
  }

  // ========================
  // MAIN APP LAYOUT
  // ========================
  function renderView() {
    if (!currentUser) return null;

    switch (activeView) {
      case 'dashboard':
        return (
          <div className="space-y-6">
            {/* Dashboard header */}
            <div>
              <h2 className="text-xl font-bold text-slate-800">Dashboard</h2>
              <p className="text-sm text-slate-500">Welcome back, {currentUser.name.split(' ')[0]}</p>
            </div>

            {/* Check-in widget - hide for system accounts */}
            {!isSystemAccount && (
              <CheckInWidget
                currentUser={currentUser}
                todayRecord={todayRecord}
                policyConfig={policyConfig}
                onCheckIn={handleCheckIn}
                onCheckOut={handleCheckOut}
                onStartBreak={handleStartBreak}
                onEndBreak={handleEndBreak}
                onBreakExceeded={handleBreakExceeded}
                onOvertimeAlert={handleOvertimeAlert}
                onMissedCheckout={handleMissedCheckout}
                onWeekendCheckIn={handleWeekendCheckIn}
                onNoTasks={handleNoTasks}
              />
            )}

            {/* Announcements */}
            <AnnouncementsWidget
              announcements={announcements}
              currentUser={currentUser}
              onAdd={handleAddAnnouncement}
              onEdit={handleEditAnnouncement}
              onDelete={handleDeleteAnnouncement}
            />

            {/* Policy Rules preview */}
            {policyConfig.customRules.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-700 mb-3">Policy & Rules</h3>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {policyConfig.customRules.map((rule, i) => (
                    <p key={i} className="text-xs text-slate-600">{rule}</p>
                  ))}
                </div>
              </div>
            )}
          </div>
        );

      case 'attendance':
        return (
          <AttendanceLog
            currentUser={currentUser}
            employees={employees}
            attendanceRecords={attendanceRecords}
            policyConfig={policyConfig}
            onAddRecord={handleAddRecord}
            onUpdateRecord={handleUpdateRecord}
            onDeleteRecord={handleDeleteRecord}
            onApproveOvertime={handleApproveOvertime}
            onAppeal={handleAppeal}
            onAdminAction={handleAdminAction}
          />
        );

      case 'leave':
        return (
          <LeaveModule
            currentUser={currentUser}
            employees={employees}
            leaveRequests={leaveRequests}
            policyConfig={policyConfig}
            onSubmitRequest={handleSubmitLeave}
            onApprove={handleApproveLeave}
            onReject={handleRejectLeave}
          />
        );

      case 'directory':
        return (
          <EmployeeDirectory
            currentUser={currentUser}
            employees={employees}
            attendanceRecords={attendanceRecords}
            onAdd={handleAddEmployee}
            onUpdate={handleUpdateEmployee}
            onSendNotification={handleSendPrivateNotification}
          />
        );

      case 'approvals':
        return (
          <ApprovalsWidget
            leaveRequests={leaveRequests}
            attendanceRecords={attendanceRecords}
            employees={employees}
            currentUserEmail={currentUser.email}
            currentUserRole={currentUser.role}
            onLeaveAction={handleLeaveAction}
            onAttendanceAppeal={handleAttendanceAppeal}
          />
        );

      case 'reports':
        return (
          <ReportsView
            currentUser={currentUser}
            employees={employees}
            attendanceRecords={attendanceRecords}
            leaveRequests={leaveRequests}
            policyConfig={policyConfig}
          />
        );

      case 'finance':
        return (
          <FinanceModule
            currentEmployee={currentUser}
            employees={employees}
            transactions={transactions}
            clients={clients}
            payrollEntries={payrollEntries}
            onAddTransaction={handleAddTransaction}
            onAddAdjustment={handleAddAdjustment}
            onUpdateSalary={handleUpdateSalary}
          />
        );

      case 'announcements':
        return (
          <AnnouncementsWidget
            announcements={announcements}
            currentUser={currentUser}
            onAdd={handleAddAnnouncement}
            onEdit={handleEditAnnouncement}
            onDelete={handleDeleteAnnouncement}
          />
        );

      case 'profile':
        return (
          <MyProfile
            employee={currentUser}
            allAttendance={attendanceRecords}
            leaveRequests={leaveRequests}
            policyConfig={policyConfig}
            onPasswordChange={handlePasswordChange}
            onProfileUpdate={handleProfileUpdate}
          />
        );

      case 'settings':
        return (
          <PolicySettings
            policyConfig={policyConfig}
            onSave={handleSavePolicy}
            canEdit={canEditPolicy}
          />
        );

      case 'courses':
        return (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-800">Courses & Learning</h2>
            <div className="grid gap-4">
              <a
                href="https://courses.lofistack.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-4 p-4 bg-white rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                  <span className="text-blue-600 font-bold text-lg">L</span>
                </div>
                <div>
                  <div className="font-medium text-slate-800">LofiStack Courses</div>
                  <div className="text-xs text-slate-400">Access your training materials and courses</div>
                </div>
              </a>
              <a
                href="https://lofistack.proofhub.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-4 p-4 bg-white rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center">
                  <span className="text-purple-600 font-bold text-lg">P</span>
                </div>
                <div>
                  <div className="font-medium text-slate-800">ProofHub</div>
                  <div className="text-xs text-slate-400">Project management and collaboration</div>
                </div>
              </a>
            </div>
          </div>
        );

      default:
        return (
          <div className="text-center py-16 text-slate-400">
            <div className="text-4xl mb-2">🔧</div>
            <p>This section is under construction</p>
          </div>
        );
    }
  }

  return (
    <GlobalErrorBoundary>
      <div className="flex h-screen bg-white overflow-hidden">
        {/* Sidebar */}
        <Sidebar
          currentUser={currentUser}
          activeView={activeView}
          onViewChange={(view) => { setActiveView(view); setIsMobileOpen(false); }}
          onLogout={handleLogout}
          notificationCount={unreadCount}
          isConnected={isConnected}
          isMobileOpen={isMobileOpen}
          onMobileClose={() => setIsMobileOpen(false)}
        />

        {/* Main content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Top bar (mobile) */}
          <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200">
            <button
              onClick={() => setIsMobileOpen(true)}
              className="p-2 rounded-lg hover:bg-slate-100"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <span className="font-semibold text-slate-800">LofiStack OS</span>
            <button
              onClick={() => setShowNotifications(true)}
              className="relative p-2 rounded-lg hover:bg-slate-100"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          </div>

          {/* Content area */}
          <div className="flex-1 overflow-y-auto p-4 md:p-6">
            {loading && (
              <div className="flex items-center gap-2 text-sm text-slate-400 mb-4">
                <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                Loading...
              </div>
            )}
            {renderView()}
          </div>
        </div>

        {/* Notification Panel */}
        {showNotifications && (
          <div className="fixed inset-0 z-50">
            <div className="absolute inset-0 bg-black/20" onClick={() => setShowNotifications(false)} />
            <div className="absolute right-0 top-0 h-full w-full max-w-sm bg-white shadow-2xl overflow-y-auto">
              <NotificationPanel
                notifications={notifications}
                onMarkRead={handleMarkRead}
                onClose={() => setShowNotifications(false)}
              />
            </div>
          </div>
        )}
      </div>
    </GlobalErrorBoundary>
  );
}
