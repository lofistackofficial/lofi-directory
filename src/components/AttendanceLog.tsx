import React, { useState } from 'react';
import { Clock, Calendar, ChevronLeft, ChevronRight, Edit2, Trash2, Plus, AlertTriangle, Coffee, CheckCircle } from 'lucide-react';
import { AttendanceRecord, Employee, PolicyConfig } from '../types';
import { formatDhakaTime, getDayStateLabel, getSeverityLabel } from '../utils/attendanceUtils';
import { PLACEHOLDER_EMPLOYEES } from '../constants';

interface AttendanceLogProps {
  currentUser: Employee;
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  policyConfig: PolicyConfig;
  onAddRecord: (record: Partial<AttendanceRecord>) => void;
  onUpdateRecord: (id: string, updates: Partial<AttendanceRecord>) => void;
  onDeleteRecord: (id: string) => void;
  onApproveOvertime: (id: string, role: 'hr' | 'admin', approved: boolean) => void;
  onAppeal: (id: string, reason: string, proposedTime?: string) => void;
  onAdminAction: (id: string, action: 'APPROVE' | 'REJECT', notes?: string) => void;
}

export function AttendanceLog({
  currentUser,
  employees,
  attendanceRecords,
  policyConfig,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  onApproveOvertime,
  onAppeal,
  onAdminAction,
}: AttendanceLogProps) {
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [appealRecord, setAppealRecord] = useState<AttendanceRecord | null>(null);
  const [appealReason, setAppealReason] = useState('');
  const [proposedTime, setProposedTime] = useState('');
  const [filterEmployeeId, setFilterEmployeeId] = useState('');
  const [addForm, setAddForm] = useState({
    employeeId: currentUser.id,
    date: new Date().toISOString().split('T')[0],
    checkInTime: '',
    checkOutTime: '',
    status: 'PRESENT' as AttendanceRecord['status'],
    notes: '',
  });

  const isAdmin = currentUser.role === 'ADMIN';
  const isHR = currentUser.role === 'HR';
  const canManage = isAdmin || isHR;

  // Filter records for current user (unless admin/hr)
  const visibleRecords = canManage
    ? attendanceRecords.filter(r => !filterEmployeeId || r.employeeId === filterEmployeeId)
    : attendanceRecords.filter(r => r.employeeId === currentUser.id);

  // Filter by month
  const monthRecords = visibleRecords.filter(r => r.date.startsWith(selectedMonth));

  const prevMonth = () => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const date = new Date(y, m - 2, 1);
    setSelectedMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  };

  const nextMonth = () => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const date = new Date(y, m, 1);
    setSelectedMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  };

  function getStatusBadge(record: AttendanceRecord) {
    const statusColors: Record<string, string> = {
      PRESENT: 'bg-green-100 text-green-700',
      LATE: 'bg-amber-100 text-amber-700',
      ABSENT: 'bg-red-100 text-red-700',
      LEAVE: 'bg-blue-100 text-blue-700',
      HOLIDAY: 'bg-purple-100 text-purple-700',
      WEEKEND: 'bg-slate-100 text-slate-600',
      WEEKEND_PENDING: 'bg-amber-100 text-amber-700',
      HALF_DAY: 'bg-teal-100 text-teal-700',
    };

    return (
      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[record.status] || 'bg-slate-100 text-slate-600'}`}>
        {getDayStateLabel(record.status)}
        {record.status === 'LATE' && record.lateSeverity !== 'NONE' && ` (${(record.latePenalty * 100).toFixed(0)}% penalty)`}
      </span>
    );
  }

  function handleSubmitManual() {
    if (!addForm.employeeId || !addForm.date) return;
    const employee = employees.find(e => e.id === addForm.employeeId);

    // Create UTC timestamps for the provided times
    const toUTCFromDhaka = (date: string, time: string): string | undefined => {
      if (!time) return undefined;
      // Treat the input as Dhaka time (UTC+6)
      const [h, m] = time.split(':').map(Number);
      const d = new Date(`${date}T00:00:00Z`);
      d.setUTCHours(h - 6, m, 0, 0); // subtract 6 to convert Dhaka to UTC
      return d.toISOString();
    };

    const record: Partial<AttendanceRecord> = {
      id: `ATT_${addForm.employeeId}_${addForm.date}`,
      employeeId: addForm.employeeId,
      date: addForm.date,
      checkInTime: toUTCFromDhaka(addForm.date, addForm.checkInTime),
      checkOutTime: toUTCFromDhaka(addForm.date, addForm.checkOutTime),
      status: addForm.status,
      lateSeverity: 'NONE',
      latePenalty: 0,
      totalWorkMinutes: 0,
      totalBreakMinutes: 0,
      breakHistory: [],
      notes: addForm.notes,
      auditTrail: [{
        timestamp: new Date().toISOString(),
        action: 'Manual Entry',
        performedBy: currentUser.name,
        details: `Manually added by ${currentUser.name}`,
      }],
    };

    onAddRecord(record);
    setShowAddForm(false);
    setAddForm({ employeeId: currentUser.id, date: new Date().toISOString().split('T')[0], checkInTime: '', checkOutTime: '', status: 'PRESENT', notes: '' });
  }

  function handleAppealSubmit() {
    if (!appealRecord || !appealReason.trim()) return;
    onAppeal(appealRecord.id, appealReason, proposedTime || undefined);
    setAppealRecord(null);
    setAppealReason('');
    setProposedTime('');
  }

  function getEmployeeName(id: string): string {
    const emp = employees.find(e => e.id === id);
    return emp?.name || id;
  }

  // Calendar view
  function renderCalendar() {
    const [year, month] = selectedMonth.split('-').map(Number);
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);
    const startWeekday = firstDay.getDay(); // 0=Sun
    const days = [];

    // Padding
    for (let i = 0; i < startWeekday; i++) {
      days.push(null);
    }
    for (let d = 1; d <= lastDay.getDate(); d++) {
      days.push(d);
    }

    const recordMap = new Map<string, AttendanceRecord>();
    monthRecords.forEach(r => {
      const day = parseInt(r.date.split('-')[2]);
      recordMap.set(String(day), r);
    });

    const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return (
      <div className="overflow-x-auto">
        <div className="min-w-[600px]">
          <div className="grid grid-cols-7 gap-1 mb-2">
            {dayLabels.map(d => (
              <div key={d} className="text-center text-xs font-medium text-slate-500 py-1">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((day, i) => {
              if (!day) return <div key={`empty-${i}`} />;
              const record = recordMap.get(String(day));
              const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const today = new Date().toISOString().split('T')[0];
              const isToday = dateStr === today;

              let bg = 'bg-slate-50';
              let text = 'text-slate-500';
              if (record) {
                switch (record.status) {
                  case 'PRESENT': bg = 'bg-green-100'; text = 'text-green-700'; break;
                  case 'LATE': bg = 'bg-amber-100'; text = 'text-amber-700'; break;
                  case 'ABSENT': bg = 'bg-red-100'; text = 'text-red-700'; break;
                  case 'LEAVE': bg = 'bg-blue-100'; text = 'text-blue-700'; break;
                  case 'HOLIDAY': bg = 'bg-purple-100'; text = 'text-purple-700'; break;
                  case 'WEEKEND': bg = 'bg-slate-200'; text = 'text-slate-500'; break;
                  case 'HALF_DAY': bg = 'bg-teal-100'; text = 'text-teal-700'; break;
                  case 'WEEKEND_PENDING': bg = 'bg-amber-100'; text = 'text-amber-700'; break;
                }
              }

              return (
                <div
                  key={day}
                  className={`${bg} ${text} rounded-lg p-1.5 text-center min-h-[48px] ${isToday ? 'ring-2 ring-blue-500' : ''}`}
                >
                  <div className="text-xs font-semibold">{day}</div>
                  {record && (
                    <div className="text-[10px] leading-tight mt-0.5">
                      {record.checkInTime && formatDhakaTime(record.checkInTime)}
                      {record.notes?.includes('Paid Leave') && (
                        <div>Paid Leave</div>
                      )}
                      {record.notes?.includes('Half Day') && (
                        <div>Half Day</div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const eligibleEmployees = employees.filter(e =>
    !['admin@lofistack.com', 'hr@lofistack.com'].includes(e.email) &&
    !PLACEHOLDER_EMPLOYEES.includes(e.name)
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-800">
          {canManage ? 'Attendance Management' : 'My Attendance'}
        </h2>
        <div className="flex flex-wrap gap-2">
          {canManage && (
            <button
              onClick={() => setShowAddForm(true)}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
            >
              <Plus size={16} /> Add Record
            </button>
          )}
          <div className="flex border border-slate-200 rounded-lg overflow-hidden">
            <button
              onClick={() => setView('list')}
              className={`px-3 py-1.5 text-sm ${view === 'list' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              List
            </button>
            <button
              onClick={() => setView('calendar')}
              className={`px-3 py-1.5 text-sm ${view === 'calendar' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <Calendar size={14} className="inline mr-1" />Calendar
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex items-center gap-2">
          <button onClick={prevMonth} className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50">
            <ChevronLeft size={16} />
          </button>
          <span className="text-sm font-medium text-slate-700 min-w-[120px] text-center">
            {new Date(selectedMonth + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </span>
          <button onClick={nextMonth} className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50">
            <ChevronRight size={16} />
          </button>
        </div>

        {canManage && (
          <select
            value={filterEmployeeId}
            onChange={e => setFilterEmployeeId(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-700 bg-white"
          >
            <option value="">All Employees</option>
            {eligibleEmployees.map(e => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Content */}
      <div className="bg-white rounded-xl border border-slate-200">
        {view === 'calendar' ? (
          <div className="p-4">
            {renderCalendar()}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 text-left">
                  <th className="px-4 py-3 text-xs font-medium text-slate-500 uppercase">Date</th>
                  {canManage && <th className="px-4 py-3 text-xs font-medium text-slate-500 uppercase">Employee</th>}
                  <th className="px-4 py-3 text-xs font-medium text-slate-500 uppercase">Check In</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-500 uppercase">Check Out</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-500 uppercase">Status</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-500 uppercase">Break</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-500 uppercase">Notes</th>
                  <th className="px-4 py-3 text-xs font-medium text-slate-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthRecords.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 8 : 7} className="px-4 py-8 text-center text-slate-400 text-sm">
                      No attendance records for this month
                    </td>
                  </tr>
                ) : (
                  monthRecords.map(record => (
                    <tr key={record.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-sm text-slate-700 whitespace-nowrap">
                        {new Date(record.date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-sm text-slate-700">{getEmployeeName(record.employeeId)}</td>
                      )}
                      <td className="px-4 py-3 text-sm text-slate-700 whitespace-nowrap">
                        {record.checkInTime ? formatDhakaTime(record.checkInTime) : <span className="text-slate-300">--:--</span>}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700 whitespace-nowrap">
                        {record.checkOutTime ? formatDhakaTime(record.checkOutTime) : (
                          record.checkInTime ? <span className="text-amber-400 text-xs">Pending</span> : <span className="text-slate-300">--:--</span>
                        )}
                      </td>
                      <td className="px-4 py-3">{getStatusBadge(record)}</td>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {record.totalBreakMinutes > 0 && (
                          <span className="flex items-center gap-1">
                            <Coffee size={12} /> {record.totalBreakMinutes}m
                          </span>
                        )}
                        {record.isOvertime && (
                          <span className="text-orange-500 font-medium">OT</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 max-w-[160px] truncate">
                        {record.notes || record.earlyReason}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          {!canManage && record.checkInTime && !record.adjustmentRequested && (
                            <button
                              onClick={() => { setAppealRecord(record); }}
                              className="text-xs text-blue-600 hover:text-blue-700 px-2 py-1 border border-blue-200 rounded"
                            >
                              Appeal
                            </button>
                          )}
                          {record.flaggedForReview && canManage && (
                            <>
                              <button onClick={() => onAdminAction(record.id, 'APPROVE')} className="text-xs text-green-600 hover:text-green-700 px-2 py-1 border border-green-200 rounded">
                                Approve
                              </button>
                              <button onClick={() => onAdminAction(record.id, 'REJECT')} className="text-xs text-red-600 hover:text-red-700 px-2 py-1 border border-red-200 rounded">
                                Reject
                              </button>
                            </>
                          )}
                          {canManage && (
                            <button onClick={() => onDeleteRecord(record.id)} className="text-slate-400 hover:text-red-500 p-1">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Record Modal */}
      {showAddForm && canManage && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md">
            <h3 className="font-semibold text-slate-800 mb-4">Add Manual Attendance Record</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Employee</label>
                <select
                  value={addForm.employeeId}
                  onChange={e => setAddForm(f => ({ ...f, employeeId: e.target.value }))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                >
                  {eligibleEmployees.map(e => (
                    <option key={e.id} value={e.id}>{e.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
                <input type="date" value={addForm.date} onChange={e => setAddForm(f => ({ ...f, date: e.target.value }))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Check In (Dhaka Time)</label>
                  <input type="time" value={addForm.checkInTime} onChange={e => setAddForm(f => ({ ...f, checkInTime: e.target.value }))}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Check Out (Dhaka Time)</label>
                  <input type="time" value={addForm.checkOutTime} onChange={e => setAddForm(f => ({ ...f, checkOutTime: e.target.value }))}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
                <select value={addForm.status} onChange={e => setAddForm(f => ({ ...f, status: e.target.value as AttendanceRecord['status'] }))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white">
                  <option value="PRESENT">Present</option>
                  <option value="LATE">Late</option>
                  <option value="ABSENT">Absent</option>
                  <option value="LEAVE">Leave</option>
                  <option value="HOLIDAY">Holiday</option>
                  <option value="HALF_DAY">Half Day</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
                <input type="text" value={addForm.notes} onChange={e => setAddForm(f => ({ ...f, notes: e.target.value }))}
                  placeholder="Optional notes..."
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white" />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={() => setShowAddForm(false)} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm text-slate-600">Cancel</button>
              <button onClick={handleSubmitManual} className="flex-1 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">Save Record</button>
            </div>
          </div>
        </div>
      )}

      {/* Appeal Modal */}
      {appealRecord && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md">
            <h3 className="font-semibold text-slate-800 mb-2">Submit Appeal</h3>
            <p className="text-sm text-slate-500 mb-4">
              For {appealRecord.date} — {getDayStateLabel(appealRecord.status)}
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Reason for Appeal</label>
                <textarea
                  value={appealReason}
                  onChange={e => setAppealReason(e.target.value)}
                  placeholder="Explain the issue (e.g., power outage, internet failure)..."
                  rows={3}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Proposed Check-Out Time (if missed)</label>
                <input type="time" value={proposedTime} onChange={e => setProposedTime(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white" />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={() => setAppealRecord(null)} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm">Cancel</button>
              <button onClick={handleAppealSubmit} disabled={!appealReason.trim()} className="flex-1 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium disabled:opacity-50">Submit Appeal</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
