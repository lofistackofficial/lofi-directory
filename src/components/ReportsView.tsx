import React, { useState } from 'react';
import { FileText, Download, ChevronUp, ChevronDown } from 'lucide-react';
import { Employee, AttendanceRecord, LeaveRequest, PolicyConfig } from '../types';
import { calculateLeaveEncashment } from '../utils/attendanceUtils';
import { downloadCSV } from '../utils/csvExport';
import { FINANCE_ACCESS_EMAILS, PLACEHOLDER_EMPLOYEES } from '../constants';

interface ReportsViewProps {
  currentUser: Employee;
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  policyConfig: PolicyConfig;
}

type SortDir = 'asc' | 'desc';

export function ReportsView({ currentUser, employees, attendanceRecords, leaveRequests, policyConfig }: ReportsViewProps) {
  const [activeTab, setActiveTab] = useState<'attendance' | 'financial' | 'leave'>('attendance');
  const [sortKey, setSortKey] = useState('');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [selectedEmployee, setSelectedEmployee] = useState<string | null>(null);

  const isAdmin = currentUser.role === 'ADMIN';
  const isHR = currentUser.role === 'HR';
  const canSeeAll = isAdmin || isHR;
  const canSeeFinance = FINANCE_ACCESS_EMAILS.includes(currentUser.email) ||
    currentUser.membershipRoles?.some(r => r.toLowerCase().includes('finance'));

  const visibleEmployees = employees.filter(e =>
    !PLACEHOLDER_EMPLOYEES.includes(e.name) &&
    !['admin@lofistack.com', 'hr@lofistack.com'].includes(e.email) &&
    (canSeeAll || e.id === currentUser.id)
  );

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  }

  function SortIcon({ col }: { col: string }) {
    if (sortKey !== col) return null;
    return sortDir === 'asc' ? <ChevronUp size={12} className="inline" /> : <ChevronDown size={12} className="inline" />;
  }

  function sortData<T>(data: T[], key: keyof T): T[] {
    return [...data].sort((a, b) => {
      const aVal = a[key];
      const bVal = b[key];
      const dir = sortDir === 'asc' ? 1 : -1;
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return (aVal - bVal) * dir;
      }
      return String(aVal).localeCompare(String(bVal)) * dir;
    });
  }

  // Build attendance report data
  const attendanceData = visibleEmployees.map(emp => {
    const empRecords = attendanceRecords.filter(r => r.employeeId === emp.id);
    const presentDays = empRecords.filter(r => ['PRESENT', 'LATE', 'HALF_DAY'].includes(r.status)).length;
    const lateDays = empRecords.filter(r => r.status === 'LATE').length;
    const absentDays = empRecords.filter(r => r.status === 'ABSENT').length;
    const leaveDays = leaveRequests
      .filter(lr => lr.employeeId === emp.id && lr.status === 'APPROVED')
      .reduce((sum, lr) => sum + lr.totalDays, 0);

    return {
      id: emp.id,
      name: emp.name,
      employeeNumber: emp.employeeNumber,
      designation: emp.designation,
      presentDays,
      lateDays,
      absentDays,
      leaveDays,
      totalPenalty: empRecords.reduce((sum, r) => sum + (r.latePenalty || 0), 0),
      points: emp.points,
    };
  });

  // Financial report
  const financialData = visibleEmployees.map(emp => {
    const empRecords = attendanceRecords.filter(r => r.employeeId === emp.id);
    const totalDeductions = empRecords.reduce((sum, r) => sum + (r.latePenalty || 0), 0);
    const bonuses = (emp.payrollAdjustments || [])
      .filter(adj => adj.type === 'BONUS')
      .reduce((sum, adj) => sum + (adj.currency === 'USD' ? adj.amount * 121 : adj.amount), 0);
    const leaveEncashment = calculateLeaveEncashment(emp.salary, emp.leaveBalance, policyConfig.workingDaysPerMonth);

    return {
      id: emp.id,
      name: emp.name,
      employeeNumber: emp.employeeNumber,
      salary: emp.salary,
      deductions: Math.round(totalDeductions),
      bonuses: Math.round(bonuses),
      leaveEncashment: Math.round(leaveEncashment),
      netPay: Math.round(emp.salary - totalDeductions + bonuses),
    };
  });

  // Leave report
  const leaveData = visibleEmployees.map(emp => {
    const approved = leaveRequests.filter(lr => lr.employeeId === emp.id && lr.status === 'APPROVED');
    const pending = leaveRequests.filter(lr => lr.employeeId === emp.id && lr.status === 'PENDING');
    const usedPaid = approved.filter(lr => lr.leaveType === 'PAID').reduce((sum, lr) => sum + lr.totalDays, 0);
    const usedSick = approved.filter(lr => lr.leaveType === 'SICK').reduce((sum, lr) => sum + lr.totalDays, 0);

    return {
      id: emp.id,
      name: emp.name,
      paidBalance: emp.leaveBalance,
      paidUsed: usedPaid,
      sickBalance: emp.sickLeaveBalance,
      sickUsed: usedSick,
      pendingRequests: pending.length,
    };
  });

  const sortedAttendance = sortKey ? sortData(attendanceData, sortKey as keyof typeof attendanceData[0]) : attendanceData;
  const sortedFinancial = sortKey ? sortData(financialData, sortKey as keyof typeof financialData[0]) : financialData;
  const sortedLeave = sortKey ? sortData(leaveData, sortKey as keyof typeof leaveData[0]) : leaveData;

  const breakdown = selectedEmployee
    ? attendanceRecords.filter(r => r.employeeId === selectedEmployee)
    : [];

  function ThHeader({ col, label }: { col: string; label: string }) {
    return (
      <th
        className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase cursor-pointer hover:text-slate-700 select-none"
        onClick={() => toggleSort(col)}
      >
        {label} <SortIcon col={col} />
      </th>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800">Reports & Insights</h2>
        <button
          onClick={() => {
            const data = activeTab === 'attendance' ? attendanceData : activeTab === 'financial' ? financialData : leaveData;
            downloadCSV(data as Record<string, unknown>[], `lofistack_${activeTab}_report`);
          }}
          className="flex items-center gap-2 border border-slate-200 px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-50"
        >
          <Download size={16} /> Export CSV
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-0 border-b border-slate-200">
        {[
          { id: 'attendance', label: 'Attendance Summary' },
          { id: 'financial', label: 'Financial Report', show: canSeeAll },
          { id: 'leave', label: 'Leave Report', show: canSeeAll },
        ].filter(t => t.show !== false).map(tab => (
          <button
            key={tab.id}
            onClick={() => { setActiveTab(tab.id as typeof activeTab); setSortKey(''); }}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${
              activeTab === tab.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Attendance Tab */}
      {activeTab === 'attendance' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50">
                <ThHeader col="name" label="Employee" />
                <ThHeader col="presentDays" label="Present" />
                <ThHeader col="lateDays" label="Late" />
                <ThHeader col="absentDays" label="Absent" />
                <ThHeader col="leaveDays" label="Leave" />
                <ThHeader col="totalPenalty" label="Deduction (৳)" />
                <ThHeader col="points" label="Points" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedAttendance.map(row => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-sm text-slate-800">{row.name}</div>
                    <div className="text-xs text-slate-400">{row.designation}</div>
                  </td>
                  <td className="px-4 py-3 text-sm text-green-600 font-medium">{row.presentDays}</td>
                  <td className="px-4 py-3 text-sm text-amber-600 font-medium">{row.lateDays}</td>
                  <td className="px-4 py-3 text-sm text-red-600 font-medium">{row.absentDays}</td>
                  <td className="px-4 py-3 text-sm text-blue-600 font-medium">{row.leaveDays}</td>
                  <td className="px-4 py-3 text-sm text-slate-700">
                    {row.totalPenalty > 0 ? `৳${Math.round(row.totalPenalty).toLocaleString()}` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-sm font-semibold ${row.points >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {row.points >= 0 ? '+' : ''}{row.points}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Financial Tab */}
      {activeTab === 'financial' && canSeeAll && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50">
                <ThHeader col="name" label="Employee" />
                {canSeeFinance && <ThHeader col="salary" label="Gross Salary" />}
                <ThHeader col="deductions" label="Deductions" />
                <ThHeader col="bonuses" label="Bonuses" />
                <ThHeader col="leaveEncashment" label="Leave Encashment" />
                {canSeeFinance && <ThHeader col="netPay" label="Net Pay" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedFinancial.map(row => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-sm text-slate-800">{row.name}</div>
                    <div className="text-xs text-slate-400">{row.employeeNumber}</div>
                  </td>
                  {canSeeFinance && <td className="px-4 py-3 text-sm text-slate-700">৳{row.salary.toLocaleString()}</td>}
                  <td className="px-4 py-3 text-sm text-red-600">
                    {row.deductions > 0 ? `৳${row.deductions.toLocaleString()}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-sm text-green-600">
                    {row.bonuses > 0 ? `৳${row.bonuses.toLocaleString()}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-sm text-blue-600">৳{row.leaveEncashment.toLocaleString()}</td>
                  {canSeeFinance && <td className="px-4 py-3 text-sm font-medium text-slate-800">৳{row.netPay.toLocaleString()}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Leave Tab */}
      {activeTab === 'leave' && canSeeAll && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50">
                <ThHeader col="name" label="Employee" />
                <ThHeader col="paidBalance" label="Paid Left" />
                <ThHeader col="paidUsed" label="Paid Used" />
                <ThHeader col="sickBalance" label="Sick Left" />
                <ThHeader col="sickUsed" label="Sick Used" />
                <ThHeader col="pendingRequests" label="Pending" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedLeave.map(row => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-sm text-slate-800">{row.name}</td>
                  <td className="px-4 py-3 text-sm text-green-600 font-medium">{row.paidBalance}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{row.paidUsed}</td>
                  <td className="px-4 py-3 text-sm text-amber-600 font-medium">{row.sickBalance}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{row.sickUsed}</td>
                  <td className="px-4 py-3 text-sm text-blue-600">{row.pendingRequests}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail breakdown modal */}
      {selectedEmployee && (
        <div className="fixed inset-0 bg-black/50 flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-2xl my-4 p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-slate-800">Attendance Detail</h3>
              <button onClick={() => setSelectedEmployee(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">Date</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">Status</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">Check In</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">Check Out</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">Deduction</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {breakdown.map(r => (
                    <tr key={r.id}>
                      <td className="px-3 py-2">{r.date}</td>
                      <td className="px-3 py-2">{r.status}</td>
                      <td className="px-3 py-2">{r.checkInTime ? new Date(r.checkInTime).toLocaleTimeString() : '—'}</td>
                      <td className="px-3 py-2">{r.checkOutTime ? new Date(r.checkOutTime).toLocaleTimeString() : '—'}</td>
                      <td className="px-3 py-2">{r.latePenalty > 0 ? `৳${Math.round(r.latePenalty)}` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
