import React, { useState } from 'react';
import { CheckCircle, XCircle, Clock, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { LeaveRequest, AttendanceRecord, Employee } from '../types';

interface ApprovalsWidgetProps {
  leaveRequests: LeaveRequest[];
  attendanceRecords: AttendanceRecord[];
  employees: Employee[];
  currentUserEmail: string;
  currentUserRole: string;
  onLeaveAction: (id: string, action: 'APPROVED' | 'REJECTED', note?: string) => Promise<void>;
  onAttendanceAppeal: (id: string, action: 'APPROVED' | 'REJECTED', note?: string) => Promise<void>;
  onOvertimeAction?: (id: string, action: 'APPROVED' | 'REJECTED') => Promise<void>;
}

export function ApprovalsWidget({
  leaveRequests,
  attendanceRecords,
  employees,
  currentUserEmail,
  currentUserRole,
  onLeaveAction,
  onAttendanceAppeal,
}: ApprovalsWidgetProps) {
  const [activeTab, setActiveTab] = useState<'leave' | 'appeals' | 'overtime'>('leave');
  const [expandedItem, setExpandedItem] = useState<string | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [processing, setProcessing] = useState<string | null>(null);

  const canApprove = ['ADMIN', 'HR'].includes(currentUserRole);

  const pendingLeaves = leaveRequests.filter(l => l.status === 'PENDING');
  const pendingAppeals = attendanceRecords.filter(a => a.appeal?.status === 'PENDING');
  const overtimeRequests = attendanceRecords.filter(a => a.overtimeStatus === 'PENDING');

  const totalPending = pendingLeaves.length + pendingAppeals.length + overtimeRequests.length;

  function getEmployee(id: string) {
    return employees.find(e => e.id === id);
  }

  async function handleLeave(id: string, action: 'APPROVED' | 'REJECTED') {
    setProcessing(id);
    try {
      await onLeaveAction(id, action, noteInputs[id]);
      setNoteInputs(n => { const copy = { ...n }; delete copy[id]; return copy; });
      setExpandedItem(null);
    } finally {
      setProcessing(null);
    }
  }

  async function handleAppeal(id: string, action: 'APPROVED' | 'REJECTED') {
    setProcessing(id);
    try {
      await onAttendanceAppeal(id, action, noteInputs[id]);
      setNoteInputs(n => { const copy = { ...n }; delete copy[id]; return copy; });
      setExpandedItem(null);
    } finally {
      setProcessing(null);
    }
  }

  const leaveTypeColors: Record<string, string> = {
    PAID: 'bg-blue-100 text-blue-700',
    SICK: 'bg-green-100 text-green-700',
    CASUAL: 'bg-purple-100 text-purple-700',
    UNPAID: 'bg-gray-100 text-gray-700',
    EMERGENCY: 'bg-red-100 text-red-700',
  };

  const urgencyColors: Record<string, string> = {
    LOW: 'text-slate-500',
    NORMAL: 'text-blue-500',
    HIGH: 'text-orange-500',
    CRITICAL: 'text-red-500',
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800">Approvals</h2>
        {totalPending > 0 && (
          <span className="bg-red-100 text-red-700 text-xs font-bold px-2 py-1 rounded-full">
            {totalPending} pending
          </span>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200">
        {[
          { id: 'leave', label: 'Leave Requests', count: pendingLeaves.length },
          { id: 'appeals', label: 'Attendance Appeals', count: pendingAppeals.length },
          { id: 'overtime', label: 'Overtime', count: overtimeRequests.length },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id as typeof activeTab)}
            className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === t.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.label}
            {t.count > 0 && (
              <span className="bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Leave Requests */}
      {activeTab === 'leave' && (
        <div className="space-y-3">
          {pendingLeaves.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm bg-white rounded-xl border border-slate-200">
              <CheckCircle size={32} className="mx-auto mb-2 text-green-300" />
              No pending leave requests
            </div>
          ) : (
            pendingLeaves.map(leave => {
              const emp = getEmployee(leave.employeeId);
              const isExpanded = expandedItem === leave.id;
              const isProcessing = processing === leave.id;

              return (
                <div key={leave.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div
                    className="p-4 cursor-pointer hover:bg-slate-50"
                    onClick={() => setExpandedItem(isExpanded ? null : leave.id)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white text-sm font-bold">
                          {emp?.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-slate-800">{emp?.name}</div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${leaveTypeColors[leave.leaveType || ''] || 'bg-gray-100 text-gray-700'}`}>
                              {leave.leaveType}
                            </span>
                            {leave.urgency && (
                              <span className={`text-xs font-medium ${urgencyColors[leave.urgency] || 'text-slate-500'}`}>
                                {leave.urgency}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-right">
                          <div className="text-xs text-slate-500">{leave.totalDays || 1} day{(leave.totalDays || 1) !== 1 ? 's' : ''}</div>
                          <div className="text-xs text-slate-400">
                            {new Date(leave.submittedAt).toLocaleDateString()}
                          </div>
                        </div>
                        {isExpanded ? <ChevronUp size={14} className="text-slate-400" /> : <ChevronDown size={14} className="text-slate-400" />}
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-0 border-t border-slate-100 bg-slate-50 space-y-3">
                      <div className="text-sm text-slate-700">
                        <strong>Dates:</strong> {leave.dateRanges?.map(r => `${r.start}${r.end && r.end !== r.start ? ` – ${r.end}` : ''}`).join(', ') || '—'}
                      </div>
                      <div className="text-sm text-slate-700">
                        <strong>Reason:</strong> {leave.reason}
                      </div>
                      {leave.urgencyNote && (
                        <div className="text-xs text-orange-600 bg-orange-50 rounded p-2">
                          <AlertTriangle size={12} className="inline mr-1" />
                          {leave.urgencyNote}
                        </div>
                      )}
                      {canApprove && (
                        <>
                          <textarea
                            value={noteInputs[leave.id] || ''}
                            onChange={e => setNoteInputs(n => ({ ...n, [leave.id]: e.target.value }))}
                            placeholder="Add a note (optional)..."
                            rows={2}
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 bg-white resize-none"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleLeave(leave.id, 'REJECTED')}
                              disabled={isProcessing}
                              className="flex-1 flex items-center justify-center gap-1 py-2 border border-red-200 text-red-600 rounded-lg text-sm hover:bg-red-50 disabled:opacity-50"
                            >
                              <XCircle size={14} /> Reject
                            </button>
                            <button
                              onClick={() => handleLeave(leave.id, 'APPROVED')}
                              disabled={isProcessing}
                              className="flex-1 flex items-center justify-center gap-1 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50"
                            >
                              <CheckCircle size={14} /> {isProcessing ? 'Processing...' : 'Approve'}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* Processed leaves */}
          {leaveRequests.filter(l => l.status !== 'PENDING').slice(0, 5).map(leave => {
            const emp = getEmployee(leave.employeeId);
            return (
              <div key={leave.id} className="bg-white rounded-xl border border-slate-100 p-3 opacity-70">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center text-slate-500 text-xs font-bold">
                      {emp?.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                    </div>
                    <div>
                      <div className="text-xs font-medium text-slate-700">{emp?.name} — {leave.leaveType}</div>
                      <div className="text-xs text-slate-400">{leave.totalDays || 1} day(s)</div>
                    </div>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    leave.status === 'APPROVED' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {leave.status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Attendance Appeals */}
      {activeTab === 'appeals' && (
        <div className="space-y-3">
          {pendingAppeals.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm bg-white rounded-xl border border-slate-200">
              <CheckCircle size={32} className="mx-auto mb-2 text-green-300" />
              No pending attendance appeals
            </div>
          ) : (
            pendingAppeals.map(record => {
              const emp = getEmployee(record.employeeId);
              const isExpanded = expandedItem === record.id;
              const isProcessing = processing === record.id;

              return (
                <div key={record.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div
                    className="p-4 cursor-pointer hover:bg-slate-50"
                    onClick={() => setExpandedItem(isExpanded ? null : record.id)}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-medium text-slate-800">{emp?.name}</div>
                        <div className="text-xs text-slate-500">
                          {record.date} — Current: <span className="font-medium">{record.status}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock size={12} className="text-amber-500" />
                        <span className="text-xs text-amber-600 font-medium">Pending</span>
                        {isExpanded ? <ChevronUp size={14} className="text-slate-400 ml-1" /> : <ChevronDown size={14} className="text-slate-400 ml-1" />}
                      </div>
                    </div>
                  </div>

                  {isExpanded && record.appeal && (
                    <div className="px-4 pb-4 pt-0 border-t border-slate-100 bg-slate-50 space-y-3">
                      <div className="text-sm text-slate-700">
                        <strong>Appeal Reason:</strong> {record.appeal.reason}
                      </div>
                      {record.appeal.requestedStatus && (
                        <div className="text-sm text-slate-700">
                          <strong>Requested Status:</strong> {record.appeal.requestedStatus}
                        </div>
                      )}
                      {canApprove && (
                        <>
                          <textarea
                            value={noteInputs[record.id] || ''}
                            onChange={e => setNoteInputs(n => ({ ...n, [record.id]: e.target.value }))}
                            placeholder="Add a note (optional)..."
                            rows={2}
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 bg-white resize-none"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleAppeal(record.id, 'REJECTED')}
                              disabled={isProcessing}
                              className="flex-1 flex items-center justify-center gap-1 py-2 border border-red-200 text-red-600 rounded-lg text-sm hover:bg-red-50 disabled:opacity-50"
                            >
                              <XCircle size={14} /> Reject
                            </button>
                            <button
                              onClick={() => handleAppeal(record.id, 'APPROVED')}
                              disabled={isProcessing}
                              className="flex-1 flex items-center justify-center gap-1 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50"
                            >
                              <CheckCircle size={14} /> {isProcessing ? 'Processing...' : 'Approve'}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Overtime Requests */}
      {activeTab === 'overtime' && (
        <div className="space-y-3">
          {overtimeRequests.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm bg-white rounded-xl border border-slate-200">
              <CheckCircle size={32} className="mx-auto mb-2 text-green-300" />
              No pending overtime requests
            </div>
          ) : (
            overtimeRequests.map(record => {
              const emp = getEmployee(record.employeeId);
              return (
                <div key={record.id} className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-medium text-slate-800">{emp?.name}</div>
                      <div className="text-xs text-slate-500">{record.date}</div>
                      {record.overtimeMinutes && (
                        <div className="text-xs text-blue-600 mt-0.5">
                          +{Math.floor(record.overtimeMinutes / 60)}h {record.overtimeMinutes % 60}m overtime
                        </div>
                      )}
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-yellow-100 text-yellow-700">
                      Pending Approval
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
