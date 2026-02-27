import React, { useState } from 'react';
import { User, Key, Clock, Award, Calendar, TrendingUp, Edit2, Save, X, Eye, EyeOff } from 'lucide-react';
import { Employee, AttendanceRecord, LeaveRequest, PolicyConfig } from '../types';
import { OWNER_EMAILS } from '../constants';

interface MyProfileProps {
  employee: Employee;
  allAttendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  policyConfig: PolicyConfig;
  onPasswordChange: (employeeId: string, newPassword: string) => Promise<void>;
  onProfileUpdate: (employeeId: string, updates: Partial<Employee>) => Promise<void>;
}

export function MyProfile({ employee, allAttendance, leaveRequests, policyConfig, onPasswordChange, onProfileUpdate }: MyProfileProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'attendance' | 'leave' | 'security'>('overview');
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwords, setPasswords] = useState({ current: '', newPass: '', confirm: '' });
  const [showPass, setShowPass] = useState({ current: false, new: false, confirm: false });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const myAttendance = allAttendance.filter(a => a.employeeId === employee.id).sort((a, b) => b.date.localeCompare(a.date));
  const myLeaves = leaveRequests.filter(l => l.employeeId === employee.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

  const isOwner = OWNER_EMAILS.includes(employee.email);

  // Stats
  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthAttendance = myAttendance.filter(a => a.date.startsWith(currentMonth));
  const onTimeCount = monthAttendance.filter(a => a.status === 'PRESENT').length;
  const lateCount = monthAttendance.filter(a => a.status === 'LATE').length;
  const absentCount = monthAttendance.filter(a => a.status === 'ABSENT').length;

  // Leave balances
  const currentYear = new Date().getFullYear().toString();
  const approvedLeaves = myLeaves.filter(l => l.status === 'APPROVED' && l.submittedAt.startsWith(currentYear));
  const usedPaid = approvedLeaves.filter(l => (l.leaveType || l.type) === 'PAID').reduce((sum, l) => sum + (l.totalDays || 1), 0);
  const usedSick = approvedLeaves.filter(l => (l.leaveType || l.type) === 'SICK').reduce((sum, l) => sum + (l.totalDays || 1), 0);
  const usedCasual = approvedLeaves.filter(l => (l.leaveType || l.type) === 'CASUAL').reduce((sum, l) => sum + (l.totalDays || 1), 0);

  const paidRemaining = Math.max(0, policyConfig.paidLeavePerYear - usedPaid);
  const sickRemaining = Math.max(0, policyConfig.sickLeavePerYear - usedSick);
  const casualRemaining = Math.max(0, policyConfig.casualLeavePerYear - usedCasual);

  const roleColors: Record<string, string> = {
    ADMIN: 'bg-red-100 text-red-700',
    HR: 'bg-purple-100 text-purple-700',
    PM: 'bg-blue-100 text-blue-700',
    TEAM_LEAD: 'bg-indigo-100 text-indigo-700',
    EMPLOYEE: 'bg-green-100 text-green-700',
    INTERN: 'bg-yellow-100 text-yellow-700',
  };

  const statusColors: Record<string, string> = {
    PRESENT: 'text-green-600 bg-green-50',
    LATE: 'text-yellow-600 bg-yellow-50',
    ABSENT: 'text-red-700 bg-red-50',
    HOLIDAY: 'text-blue-600 bg-blue-50',
    WEEKEND: 'text-slate-500 bg-slate-50',
    LEAVE: 'text-teal-600 bg-teal-50',
    HALF_DAY: 'text-purple-600 bg-purple-50',
    WEEKEND_PENDING: 'text-amber-600 bg-amber-50',
  };

  async function handlePasswordChange() {
    if (!passwords.newPass || passwords.newPass !== passwords.confirm) {
      setMessage({ type: 'error', text: 'New passwords do not match' });
      return;
    }
    if (passwords.newPass.length < 8) {
      setMessage({ type: 'error', text: 'Password must be at least 8 characters' });
      return;
    }
    setSaving(true);
    try {
      await onPasswordChange(employee.id, passwords.newPass);
      setMessage({ type: 'success', text: 'Password changed successfully' });
      setPasswords({ current: '', newPass: '', confirm: '' });
      setShowPasswordForm(false);
    } catch {
      setMessage({ type: 'error', text: 'Failed to change password' });
    } finally {
      setSaving(false);
      setTimeout(() => setMessage(null), 3000);
    }
  }

  async function handleSaveField(field: keyof Employee) {
    setSaving(true);
    try {
      await onProfileUpdate(employee.id, { [field]: editValue });
      setMessage({ type: 'success', text: 'Profile updated' });
      setEditingField(null);
    } catch {
      setMessage({ type: 'error', text: 'Failed to update profile' });
    } finally {
      setSaving(false);
      setTimeout(() => setMessage(null), 3000);
    }
  }

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'attendance', label: 'My Attendance' },
    { id: 'leave', label: 'My Leave' },
    { id: 'security', label: 'Security' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xl font-bold">
          {employee.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800">{employee.name}</h2>
          <div className="flex items-center gap-2 flex-wrap mt-1">
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${roleColors[employee.role] || 'bg-slate-100 text-slate-600'}`}>
              {employee.role}
            </span>
            {(employee.membershipRoles || []).filter(r => r !== employee.role).map(r => (
              <span key={r} className={`text-xs px-2 py-0.5 rounded-full font-medium ${roleColors[r] || 'bg-slate-100 text-slate-600'}`}>
                {r}
              </span>
            ))}
            {isOwner && <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-amber-100 text-amber-700">Owner</span>}
            <span className="text-xs text-slate-400">#{employee.employeeId}</span>
          </div>
        </div>
      </div>

      {message && (
        <div className={`p-3 rounded-lg text-sm ${message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
          {message.text}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id as typeof activeTab)}
            className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px whitespace-nowrap ${
              activeTab === t.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-4">
          {/* This Month Stats */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-green-50 rounded-xl p-4 text-center">
              <div className="text-2xl font-bold text-green-700">{onTimeCount}</div>
              <div className="text-xs text-green-600 mt-1">On Time</div>
            </div>
            <div className="bg-yellow-50 rounded-xl p-4 text-center">
              <div className="text-2xl font-bold text-yellow-700">{lateCount}</div>
              <div className="text-xs text-yellow-600 mt-1">Late Days</div>
            </div>
            <div className="bg-red-50 rounded-xl p-4 text-center">
              <div className="text-2xl font-bold text-red-700">{absentCount}</div>
              <div className="text-xs text-red-600 mt-1">Absent</div>
            </div>
          </div>

          {/* Points */}
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2 mb-3">
              <Award size={16} className="text-amber-500" />
              <h3 className="font-semibold text-slate-700 text-sm">Lofi Member Points</h3>
            </div>
            <div className="text-3xl font-bold text-amber-600">{employee.points ?? 0}</div>
            <div className="text-xs text-slate-400 mt-1">Cumulative performance points</div>
          </div>

          {/* Leave Balance */}
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <h3 className="font-semibold text-slate-700 text-sm mb-3">Leave Balance ({currentYear})</h3>
            <div className="space-y-3">
              {[
                { label: 'Paid Leave', used: usedPaid, total: policyConfig.paidLeavePerYear, remaining: paidRemaining, color: 'bg-blue-500' },
                { label: 'Sick Leave', used: usedSick, total: policyConfig.sickLeavePerYear, remaining: sickRemaining, color: 'bg-green-500' },
                { label: 'Casual Leave', used: usedCasual, total: policyConfig.casualLeavePerYear, remaining: casualRemaining, color: 'bg-purple-500' },
              ].map(l => (
                <div key={l.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-600">{l.label}</span>
                    <span className="text-slate-500">{l.remaining} / {l.total} days remaining</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${l.color} rounded-full`}
                      style={{ width: `${Math.min(100, (l.used / l.total) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Profile Info */}
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <h3 className="font-semibold text-slate-700 text-sm mb-3">Profile Information</h3>
            <div className="space-y-3">
              {[
                { label: 'Full Name', field: 'name', value: employee.name, editable: false },
                { label: 'Email', field: 'email', value: employee.email, editable: false },
                { label: 'Employee ID', field: 'employeeId', value: employee.employeeId || employee.employeeNumber, editable: false },
                { label: 'Department', field: 'department', value: employee.department || '—', editable: true },
                { label: 'Phone', field: 'phone', value: employee.phone || '—', editable: true },
                { label: 'Location', field: 'location', value: employee.location || '—', editable: true },
              ].map(({ label, field, value, editable }) => (
                <div key={field} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                  <div>
                    <div className="text-xs text-slate-400">{label}</div>
                    {editingField === field ? (
                      <input
                        type="text"
                        value={editValue}
                        onChange={e => setEditValue(e.target.value)}
                        className="mt-1 border border-blue-300 rounded px-2 py-1 text-sm text-slate-900 bg-white"
                        autoFocus
                      />
                    ) : (
                      <div className="text-sm text-slate-800 font-medium">{value}</div>
                    )}
                  </div>
                  {editable && (
                    editingField === field ? (
                      <div className="flex gap-1">
                        <button
                          onClick={() => handleSaveField(field as keyof Employee)}
                          disabled={saving}
                          className="p-1 text-blue-600 hover:text-blue-800"
                        >
                          <Save size={14} />
                        </button>
                        <button onClick={() => setEditingField(null)} className="p-1 text-slate-400 hover:text-slate-600">
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setEditingField(field); setEditValue(value === '—' ? '' : value); }}
                        className="p-1 text-slate-300 hover:text-slate-600"
                      >
                        <Edit2 size={14} />
                      </button>
                    )
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="space-y-3">
          <div className="text-sm text-slate-500">Showing last {Math.min(myAttendance.length, 30)} records</div>
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {myAttendance.slice(0, 30).map(record => (
              <div key={record.id} className="bg-white rounded-xl border border-slate-200 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-slate-800">{record.date}</div>
                    <div className="text-xs text-slate-400">
                      {record.checkInTime ? `In: ${record.checkInTime.slice(11, 16)}` : '—'}
                      {record.checkOutTime ? ` · Out: ${record.checkOutTime.slice(11, 16)}` : ''}
                    </div>
                    {record.lateSeverity && record.lateSeverity !== 'NONE' && (
                      <div className="text-xs text-orange-500">Penalty: {record.lateSeverity} ({(record.latePenalty * 100).toFixed(0)}%)</div>
                    )}
                  </div>
                  <div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[record.status] || 'bg-slate-100 text-slate-500'}`}>
                      {record.status.replace(/_/g, ' ')}
                    </span>
                    {record.points !== undefined && (
                      <div className={`text-xs text-center mt-1 font-medium ${record.points >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {record.points > 0 ? '+' : ''}{record.points} pts
                      </div>
                    )}
                  </div>
                </div>
                {record.notes && (
                  <div className="mt-2 text-xs text-slate-500 bg-slate-50 rounded p-2">{record.notes}</div>
                )}
              </div>
            ))}
            {myAttendance.length === 0 && (
              <div className="text-center py-12 text-slate-400 text-sm">No attendance records found</div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'leave' && (
        <div className="space-y-3">
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {myLeaves.map(leave => (
              <div key={leave.id} className="bg-white rounded-xl border border-slate-200 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-slate-800">{leave.leaveType || leave.type} Leave</div>
                    <div className="text-xs text-slate-500">
                      {leave.dateRanges?.map(r => `${r.start}${r.end && r.end !== r.start ? ` – ${r.end}` : ''}`).join(', ') || `${leave.startDate} – ${leave.endDate}`}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">{leave.reason}</div>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    leave.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
                    leave.status === 'REJECTED' ? 'bg-red-100 text-red-700' :
                    'bg-yellow-100 text-yellow-700'
                  }`}>
                    {leave.status}
                  </span>
                </div>
                {(leave.reviewNotes || leave.adminNote) && (
                  <div className="mt-2 text-xs text-slate-500 bg-slate-50 rounded p-2">
                    Note: {leave.reviewNotes || leave.adminNote}
                  </div>
                )}
              </div>
            ))}
            {myLeaves.length === 0 && (
              <div className="text-center py-12 text-slate-400 text-sm">No leave requests found</div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
          <div className="flex items-center gap-2">
            <Key size={16} className="text-slate-500" />
            <h3 className="font-semibold text-slate-700 text-sm">Change Password</h3>
          </div>
          {!showPasswordForm ? (
            <button
              onClick={() => setShowPasswordForm(true)}
              className="w-full py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50"
            >
              Change Password
            </button>
          ) : (
            <div className="space-y-3">
              {[
                { label: 'New Password', key: 'newPass' as const, show: showPass.new, toggle: () => setShowPass(s => ({ ...s, new: !s.new })) },
                { label: 'Confirm Password', key: 'confirm' as const, show: showPass.confirm, toggle: () => setShowPass(s => ({ ...s, confirm: !s.confirm })) },
              ].map(({ label, key, show, toggle }) => (
                <div key={key}>
                  <label className="block text-xs text-slate-500 mb-1">{label}</label>
                  <div className="relative">
                    <input
                      type={show ? 'text' : 'password'}
                      value={passwords[key]}
                      onChange={e => setPasswords(p => ({ ...p, [key]: e.target.value }))}
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 pr-9 text-sm text-slate-900 bg-white"
                    />
                    <button
                      type="button"
                      onClick={toggle}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {show ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
              ))}
              <div className="flex gap-2">
                <button
                  onClick={() => setShowPasswordForm(false)}
                  className="flex-1 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={handlePasswordChange}
                  disabled={saving}
                  className="flex-1 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Update Password'}
                </button>
              </div>
            </div>
          )}
          <div className="mt-4 bg-blue-50 rounded-lg p-3 text-xs text-blue-700">
            <strong>Password Tips:</strong> Use a mix of letters, numbers, and special characters. Minimum 8 characters.
          </div>
        </div>
      )}
    </div>
  );
}
