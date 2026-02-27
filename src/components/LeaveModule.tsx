import React, { useState } from 'react';
import { CalendarDays, Plus, X, Trash2, Check, AlertTriangle } from 'lucide-react';
import { LeaveRequest, DateRange, Employee, PolicyConfig } from '../types';
import { countWorkingDays } from '../utils/attendanceUtils';
import { HOLIDAYS_2026 } from '../constants';

interface LeaveModuleProps {
  currentUser: Employee;
  employees: Employee[];
  leaveRequests: LeaveRequest[];
  policyConfig: PolicyConfig;
  onSubmitRequest: (req: Partial<LeaveRequest>) => void;
  onApprove: (id: string, notes?: string) => void;
  onReject: (id: string, notes?: string) => void;
}

export function LeaveModule({ currentUser, employees, leaveRequests, policyConfig, onSubmitRequest, onApprove, onReject }: LeaveModuleProps) {
  const [showForm, setShowForm] = useState(false);
  const [dateRanges, setDateRanges] = useState<DateRange[]>([{ start: '', end: '' }]);
  const [leaveType, setLeaveType] = useState<LeaveRequest['leaveType']>('PAID');
  const [urgency, setUrgency] = useState<LeaveRequest['urgency']>('NORMAL');
  const [reason, setReason] = useState('');
  const [rejectNotes, setRejectNotes] = useState('');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'mine' | 'pending' | 'all'>('mine');

  const isAdmin = currentUser.role === 'ADMIN';
  const isHR = currentUser.role === 'HR';
  const isPM = currentUser.role === 'PM';
  const canApprove = isAdmin || isHR;

  const myRequests = leaveRequests.filter(r => r.employeeId === currentUser.id);
  const pendingRequests = leaveRequests.filter(r => r.status === 'PENDING');

  const displayedRequests = filterTab === 'mine'
    ? myRequests
    : filterTab === 'pending'
      ? pendingRequests
      : leaveRequests;

  const allHolidays = [...HOLIDAYS_2026, ...(policyConfig.holidays || [])];

  function getTotalDays(): number {
    return dateRanges.reduce((total, range) => {
      if (!range.start) return total;
      const endDate = range.end || range.start;
      const days = countWorkingDays(range.start, endDate, allHolidays);
      return total + (range.type === 'HALF' ? 0.5 : days);
    }, 0);
  }

  function validateForm(): string | null {
    if (dateRanges.some(r => !r.start)) return 'Please select dates for all ranges';
    if (!reason.trim()) return 'Please provide a reason';

    const totalDays = getTotalDays();

    // Lead time check for planned leave
    if (urgency === 'NORMAL') {
      const earliest = dateRanges.reduce((min, r) => r.start < min ? r.start : min, dateRanges[0].start);
      const today = new Date().toISOString().split('T')[0];
      const workingDaysTil = countWorkingDays(today, earliest, allHolidays);
      if (workingDaysTil < policyConfig.urgentLeaveLeadDays) {
        return `Planned leave requires ${policyConfig.urgentLeaveLeadDays} working days advance notice. Please select 'Urgent' urgency for late submissions.`;
      }
    }

    // Balance check
    if (leaveType === 'PAID' && totalDays > currentUser.leaveBalance) {
      return `Insufficient paid leave balance. You have ${currentUser.leaveBalance} days remaining.`;
    }
    if (leaveType === 'SICK' && totalDays > currentUser.sickLeaveBalance) {
      return `Insufficient sick leave balance. You have ${currentUser.sickLeaveBalance} days remaining.`;
    }
    if (leaveType === 'CASUAL' && totalDays > currentUser.casualLeaveBalance) {
      return `Insufficient casual leave balance. You have ${currentUser.casualLeaveBalance} days remaining.`;
    }

    return null;
  }

  function handleSubmit() {
    const error = validateForm();
    if (error) { alert(error); return; }

    const totalDays = getTotalDays();
    onSubmitRequest({
      id: `LR_${Date.now()}`,
      employeeId: currentUser.id,
      employeeName: currentUser.name,
      leaveType,
      urgency,
      dateRanges,
      totalDays,
      reason,
      status: 'PENDING',
      submittedAt: new Date().toISOString(),
    });

    setShowForm(false);
    setDateRanges([{ start: '', end: '' }]);
    setReason('');
    setLeaveType('PAID');
    setUrgency('NORMAL');
  }

  function getStatusBadge(status: LeaveRequest['status']) {
    const colors: Record<string, string> = {
      PENDING: 'bg-amber-100 text-amber-700',
      APPROVED: 'bg-green-100 text-green-700',
      REJECTED: 'bg-red-100 text-red-700',
      CANCELLED: 'bg-slate-100 text-slate-600',
    };
    return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${colors[status] || 'bg-slate-100'}`}>{status}</span>;
  }

  function getEmployeeName(id: string) {
    const emp = employees.find(e => e.id === id);
    return emp?.name || id;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800">Leave Management</h2>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
        >
          <Plus size={16} /> Request Leave
        </button>
      </div>

      {/* Leave Balance Summary */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-blue-600">{currentUser.leaveBalance}</div>
          <div className="text-xs text-slate-500 mt-1">Paid Leave Left</div>
          <div className="text-xs text-slate-300">of {policyConfig.paidLeavePerYear}/year</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-amber-600">{currentUser.sickLeaveBalance}</div>
          <div className="text-xs text-slate-500 mt-1">Sick Leave Left</div>
          <div className="text-xs text-slate-300">of {policyConfig.sickLeavePerYear}/year</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-emerald-600">{currentUser.casualLeaveBalance}</div>
          <div className="text-xs text-slate-500 mt-1">Casual Leave Left</div>
          <div className="text-xs text-slate-300">of {policyConfig.casualLeavePerYear}/year</div>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setFilterTab('mine')}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${filterTab === 'mine' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          My Requests ({myRequests.length})
        </button>
        {canApprove && (
          <>
            <button
              onClick={() => setFilterTab('pending')}
              className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${filterTab === 'pending' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
            >
              Pending ({pendingRequests.length})
            </button>
            <button
              onClick={() => setFilterTab('all')}
              className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${filterTab === 'all' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
            >
              All Requests
            </button>
          </>
        )}
      </div>

      {/* Requests List */}
      <div className="space-y-3">
        {displayedRequests.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400">
            <CalendarDays size={32} className="mx-auto mb-2 text-slate-300" />
            <p>No leave requests</p>
          </div>
        ) : (
          displayedRequests.map(req => (
            <div key={req.id} className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  {canApprove && (
                    <div className="font-medium text-slate-800 mb-1">{getEmployeeName(req.employeeId)}</div>
                  )}
                  <div className="flex flex-wrap gap-2 items-center mb-2">
                    {getStatusBadge(req.status)}
                    <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">{req.leaveType} Leave</span>
                    {req.urgency !== 'NORMAL' && (
                      <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">{req.urgency}</span>
                    )}
                    <span className="text-xs text-slate-500">{req.totalDays} day(s)</span>
                  </div>
                  <div className="text-sm text-slate-600 mb-2">{req.reason}</div>
                  <div className="space-y-1">
                    {req.dateRanges.map((range, i) => (
                      <div key={i} className="text-xs text-slate-500">
                        📅 {range.start}{range.end && range.end !== range.start ? ` to ${range.end}` : ''} {range.type === 'HALF' ? '(Half Day)' : ''}
                      </div>
                    ))}
                  </div>
                  {req.reviewNotes && (
                    <div className="mt-2 text-xs text-slate-500 bg-slate-50 rounded p-2">
                      Review note: {req.reviewNotes}
                    </div>
                  )}
                </div>
                {canApprove && req.status === 'PENDING' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => onApprove(req.id)}
                      className="flex items-center gap-1 px-3 py-1.5 bg-green-500 text-white text-xs rounded-lg hover:bg-green-600"
                    >
                      <Check size={14} /> Approve
                    </button>
                    <button
                      onClick={() => setRejectingId(req.id)}
                      className="flex items-center gap-1 px-3 py-1.5 bg-red-500 text-white text-xs rounded-lg hover:bg-red-600"
                    >
                      <X size={14} /> Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Leave Request Form */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-slate-800">New Leave Request</h3>
              <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Leave Type *</label>
                  <select value={leaveType} onChange={e => setLeaveType(e.target.value as LeaveRequest['leaveType'])}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white">
                    <option value="PAID">Paid Leave</option>
                    <option value="SICK">Sick Leave</option>
                    <option value="CASUAL">Casual Leave</option>
                    <option value="URGENT">Urgent Leave</option>
                    <option value="UNPAID">Unpaid Leave</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Urgency *</label>
                  <select value={urgency} onChange={e => setUrgency(e.target.value as LeaveRequest['urgency'])}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white">
                    <option value="NORMAL">Normal (5 days advance)</option>
                    <option value="URGENT">Urgent (same/next day)</option>
                    <option value="EMERGENCY">Emergency</option>
                  </select>
                </div>
              </div>

              {/* Date Ranges */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-slate-700">Date Period(s) *</label>
                  <button
                    onClick={() => setDateRanges(prev => [...prev, { start: '', end: '' }])}
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <Plus size={12} /> Add Period
                  </button>
                </div>
                {dateRanges.map((range, i) => (
                  <div key={i} className="flex gap-2 mb-2 items-center">
                    <input type="date" value={range.start}
                      onChange={e => setDateRanges(prev => prev.map((r, j) => j === i ? { ...r, start: e.target.value } : r))}
                      className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white" />
                    <span className="text-slate-400 text-sm">to</span>
                    <input type="date" value={range.end || range.start}
                      onChange={e => setDateRanges(prev => prev.map((r, j) => j === i ? { ...r, end: e.target.value } : r))}
                      className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white" />
                    <select value={range.type || 'FULL'}
                      onChange={e => setDateRanges(prev => prev.map((r, j) => j === i ? { ...r, type: e.target.value as DateRange['type'] } : r))}
                      className="border border-slate-200 rounded-lg px-2 py-2 text-xs text-slate-700 bg-white">
                      <option value="FULL">Full</option>
                      <option value="HALF">Half</option>
                    </select>
                    {dateRanges.length > 1 && (
                      <button onClick={() => setDateRanges(prev => prev.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-500">
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                ))}
                {getTotalDays() > 0 && (
                  <div className="text-xs text-slate-500 mt-1">
                    Total: <strong>{getTotalDays()} working day(s)</strong>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Reason *</label>
                <textarea
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  placeholder="Provide detailed reason for leave..."
                  rows={3}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                />
              </div>
            </div>

            <div className="flex gap-2 mt-4">
              <button onClick={() => setShowForm(false)} className="flex-1 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-600">Cancel</button>
              <button onClick={handleSubmit} className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">Submit Request</button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectingId && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm">
            <h3 className="font-semibold text-slate-800 mb-3">Reject Leave Request</h3>
            <textarea
              value={rejectNotes}
              onChange={e => setRejectNotes(e.target.value)}
              placeholder="Reason for rejection (optional)..."
              rows={3}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white mb-3"
            />
            <div className="flex gap-2">
              <button onClick={() => setRejectingId(null)} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm">Cancel</button>
              <button
                onClick={() => { onReject(rejectingId, rejectNotes); setRejectingId(null); setRejectNotes(''); }}
                className="flex-1 py-2 bg-red-500 text-white rounded-lg text-sm font-medium"
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
