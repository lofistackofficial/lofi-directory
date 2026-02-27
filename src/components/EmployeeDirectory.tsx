import React, { useState } from 'react';
import { Search, Plus, Edit2, Users, Shield, X, Eye, EyeOff, ChevronDown } from 'lucide-react';
import { Employee, AttendanceRecord, PayrollAdjustment } from '../types';
import { FINANCE_ACCESS_EMAILS, PLACEHOLDER_EMPLOYEES, SUPER_ADMIN_EMAIL, OWNER_EMAILS } from '../constants';

interface EmployeeDirectoryProps {
  currentUser: Employee;
  employees: Employee[];
  attendanceRecords: AttendanceRecord[];
  onAdd: (emp: Partial<Employee>) => void;
  onUpdate: (id: string, updates: Partial<Employee>) => void;
  onSendNotification: (employeeId: string, title: string, message: string) => void;
}

const ALL_MEMBERSHIP_ROLES = [
  'CEO', 'CTO', 'COO', 'CFO', 'Admin', 'Finance', 'HR',
  'PM-Dev', 'PM-Service', 'PM-L4', 'PM-L3', 'PM-L2',
  'Operations-L4', 'Operations-L3', 'Operations-L2',
  'Service-Team Lead', 'Creative-Team Lead', 'Dev-Team Lead',
  'Service-L4', 'Service-L3', 'Service-L2', 'Service-L1',
  'Creative-L3', 'Creative-L2', 'Creative-L1',
  'Developer-L4', 'Developer-L2', 'Developer-L1',
  'Client Acquisition-L3', 'Client Acquisition-L2', 'Client Acquisition-L1',
];

const ROLE_OPTIONS = ['ADMIN', 'HR', 'PM', 'TEAM_LEAD', 'EMPLOYEE', 'INTERN'];
const STATUS_OPTIONS = ['ACTIVE', 'RESIGNED', 'TERMINATED', 'ON_LEAVE'];

export function EmployeeDirectory({ currentUser, employees, attendanceRecords, onAdd, onUpdate, onSendNotification }: EmployeeDirectoryProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'RESIGNED' | 'TERMINATED' | 'ALL'>('ACTIVE');
  const [selectedEmp, setSelectedEmp] = useState<Employee | null>(null);
  const [activeTab, setActiveTab] = useState<'profile' | 'payroll' | 'performance' | 'security' | 'attendance' | 'offboarding'>('profile');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [notifMessage, setNotifMessage] = useState('');
  const [notifTitle, setNotifTitle] = useState('');
  const [showNotifForm, setShowNotifForm] = useState(false);
  const [adjustForm, setAdjustForm] = useState({ type: 'BONUS', amount: 0, currency: 'BDT', reason: '', month: '', paidVia: '' });
  const [showAdjustForm, setShowAdjustForm] = useState(false);

  const isAdmin = currentUser.role === 'ADMIN';
  const isHR = currentUser.role === 'HR';
  const canEdit = isAdmin || isHR;
  const canSeeSalary = FINANCE_ACCESS_EMAILS.includes(currentUser.email) ||
    currentUser.membershipRoles?.some(r => r.toLowerCase().includes('finance'));
  const isSuperAdmin = currentUser.email === SUPER_ADMIN_EMAIL;

  const [editData, setEditData] = useState<Partial<Employee>>({});

  // Filter employees
  const visibleEmployees = employees.filter(emp => {
    if (PLACEHOLDER_EMPLOYEES.includes(emp.name)) return false;
    if (['admin@lofistack.com', 'hr@lofistack.com'].includes(emp.email)) return false;
    if (statusFilter !== 'ALL' && emp.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return emp.name.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.employeeNumber.toLowerCase().includes(q) ||
        emp.designation.toLowerCase().includes(q);
    }
    return true;
  });

  function openEmployee(emp: Employee) {
    setSelectedEmp(emp);
    setEditData({});
    setEditMode(false);
    setActiveTab('profile');
  }

  function startEdit() {
    if (!selectedEmp) return;
    setEditData({
      name: selectedEmp.name,
      designation: selectedEmp.designation,
      department: selectedEmp.department,
      membershipRoles: [...(selectedEmp.membershipRoles || [])],
      phone: selectedEmp.phone,
      nid: selectedEmp.nid,
      personalEmail: selectedEmp.personalEmail,
      bloodGroup: selectedEmp.bloodGroup,
      salary: selectedEmp.salary,
      joiningDate: selectedEmp.joiningDate,
      address: selectedEmp.address,
      employeeNumber: selectedEmp.employeeNumber,
      leaveBalance: selectedEmp.leaveBalance,
      sickLeaveBalance: selectedEmp.sickLeaveBalance,
      casualLeaveBalance: selectedEmp.casualLeaveBalance,
      points: selectedEmp.points,
      role: selectedEmp.role,
      status: selectedEmp.status,
    });
    setEditMode(true);
  }

  function saveEdit() {
    if (!selectedEmp) return;
    onUpdate(selectedEmp.id, editData);
    setSelectedEmp(prev => prev ? { ...prev, ...editData } : null);
    setEditMode(false);
  }

  function addAdjustment() {
    if (!selectedEmp || !adjustForm.reason) return;
    const adj: PayrollAdjustment = {
      id: `ADJ_${Date.now()}`,
      type: adjustForm.type as PayrollAdjustment['type'],
      amount: Number(adjustForm.amount),
      currency: adjustForm.currency as 'BDT' | 'USD',
      reason: adjustForm.reason,
      month: adjustForm.month,
      paidVia: adjustForm.paidVia,
      date: new Date().toISOString().split('T')[0],
      addedBy: currentUser.name,
    };
    const newAdjs = [...(selectedEmp.payrollAdjustments || []), adj];
    const updated = { payrollAdjustments: newAdjs };
    onUpdate(selectedEmp.id, updated);
    setSelectedEmp(prev => prev ? { ...prev, payrollAdjustments: newAdjs } : null);
    setShowAdjustForm(false);
    setAdjustForm({ type: 'BONUS', amount: 0, currency: 'BDT', reason: '', month: '', paidVia: '' });
  }

  function sendNotification() {
    if (!selectedEmp || !notifTitle || !notifMessage) return;
    onSendNotification(selectedEmp.id, notifTitle, notifMessage);
    setShowNotifForm(false);
    setNotifTitle('');
    setNotifMessage('');
  }

  function toggleMembershipRole(role: string) {
    const current = editData.membershipRoles || [];
    const updated = current.includes(role)
      ? current.filter(r => r !== role)
      : [...current, role];
    setEditData(d => ({ ...d, membershipRoles: updated }));
  }

  // Quick stats for selected employee
  const empAttendance = selectedEmp
    ? attendanceRecords.filter(r => r.employeeId === selectedEmp.id)
    : [];
  const presentDays = empAttendance.filter(r => ['PRESENT', 'LATE', 'HALF_DAY'].includes(r.status)).length;
  const lateDays = empAttendance.filter(r => r.status === 'LATE').length;
  const totalDeductions = empAttendance.reduce((sum, r) => sum + (r.latePenalty || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-800">Employee Directory</h2>
        {isAdmin && (
          <button
            onClick={() => setShowAddForm(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
          >
            <Plus size={16} /> Add Employee
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name, email, ID..."
            className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="flex border border-slate-200 rounded-lg overflow-hidden">
          {(['ACTIVE', 'RESIGNED', 'TERMINATED', 'ALL'] as const).map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 text-xs font-medium ${statusFilter === s ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Employee List */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50">
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Employee</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">ID</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Role/Teams</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Points</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Leave</th>
                {canSeeSalary && <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Salary</th>}
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleEmployees.length === 0 ? (
                <tr>
                  <td colSpan={canSeeSalary ? 8 : 7} className="px-4 py-8 text-center text-slate-400 text-sm">
                    No employees found
                  </td>
                </tr>
              ) : (
                visibleEmployees.map(emp => (
                  <tr key={emp.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {emp.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-medium text-slate-800 text-sm">{emp.name}</div>
                          <div className="text-xs text-slate-400">{emp.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{emp.employeeNumber}</td>
                    <td className="px-4 py-3">
                      <div className="text-xs font-medium text-slate-700">{emp.role}</div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {(emp.membershipRoles || []).slice(0, 2).map(r => (
                          <span key={r} className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">{r}</span>
                        ))}
                        {(emp.membershipRoles || []).length > 2 && (
                          <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">+{emp.membershipRoles.length - 2}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-sm font-semibold ${emp.points >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {emp.points >= 0 ? '+' : ''}{emp.points}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{emp.leaveBalance} days</td>
                    {canSeeSalary && (
                      <td className="px-4 py-3 text-xs text-slate-600">
                        ৳{(emp.salary || 0).toLocaleString()}
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${emp.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        {emp.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => openEmployee(emp)}
                        className="text-xs text-blue-600 hover:text-blue-700 px-3 py-1.5 border border-blue-200 rounded-lg hover:bg-blue-50"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Employee Detail Modal */}
      {selectedEmp && (
        <div className="fixed inset-0 bg-black/50 flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-3xl my-4">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold">
                  {selectedEmp.name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800">{selectedEmp.name}</h3>
                  <div className="text-sm text-slate-500">{selectedEmp.designation} · {selectedEmp.employeeNumber}</div>
                </div>
              </div>
              <div className="flex gap-2">
                {canEdit && !editMode && (
                  <button onClick={startEdit} className="flex items-center gap-1 px-3 py-1.5 border border-slate-200 rounded-lg text-sm hover:bg-slate-50">
                    <Edit2 size={14} /> Edit
                  </button>
                )}
                {editMode && (
                  <>
                    <button onClick={() => setEditMode(false)} className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm">Cancel</button>
                    <button onClick={saveEdit} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm">Save</button>
                  </>
                )}
                <button onClick={() => setSelectedEmp(null)} className="text-slate-400 hover:text-slate-600 p-1">
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-0 border-b border-slate-200 overflow-x-auto">
              {[
                { id: 'profile', label: 'Profile' },
                { id: 'payroll', label: 'Payroll', show: canSeeSalary },
                { id: 'performance', label: 'Performance' },
                { id: 'attendance', label: 'Attendance' },
                { id: 'security', label: 'Security', show: isSuperAdmin },
                { id: 'offboarding', label: 'Offboarding', show: canEdit },
              ].filter(t => t.show !== false).map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px ${
                    activeTab === tab.id
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="p-6">
              {activeTab === 'profile' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { label: 'Full Name', field: 'name', editable: true },
                      { label: 'Email', field: 'email', editable: false },
                      { label: 'Employee Number', field: 'employeeNumber', editable: canEdit },
                      { label: 'Designation', field: 'designation', editable: canEdit },
                      { label: 'Department', field: 'department', editable: canEdit },
                      { label: 'Phone', field: 'phone', editable: canEdit },
                      { label: 'Personal Email', field: 'personalEmail', editable: canEdit },
                      { label: 'NID/Passport', field: 'nid', editable: canEdit },
                      { label: 'Blood Group', field: 'bloodGroup', editable: canEdit },
                      { label: 'Joining Date', field: 'joiningDate', editable: canEdit, type: 'date' },
                    ].map(({ label, field, editable, type }) => (
                      <div key={field}>
                        <label className="block text-xs font-medium text-slate-500 mb-1">{label}</label>
                        {editMode && editable ? (
                          <input
                            type={type || 'text'}
                            value={String(editData[field as keyof Employee] ?? selectedEmp[field as keyof Employee] ?? '')}
                            onChange={e => setEditData(d => ({ ...d, [field]: e.target.value }))}
                            className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white"
                          />
                        ) : (
                          <div className="text-sm text-slate-800">{String(selectedEmp[field as keyof Employee] ?? 'N/A')}</div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Address */}
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Address</label>
                    {editMode ? (
                      <textarea
                        value={editData.address ?? selectedEmp.address ?? ''}
                        onChange={e => setEditData(d => ({ ...d, address: e.target.value }))}
                        rows={2}
                        className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white"
                      />
                    ) : (
                      <div className="text-sm text-slate-800">{selectedEmp.address || 'N/A'}</div>
                    )}
                  </div>

                  {/* Membership Roles */}
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-2">Membership Roles</label>
                    {editMode ? (
                      <div className="flex flex-wrap gap-2">
                        {ALL_MEMBERSHIP_ROLES.map(r => (
                          <button
                            key={r}
                            onClick={() => toggleMembershipRole(r)}
                            className={`px-2 py-1 rounded text-xs font-medium border transition-colors ${
                              (editData.membershipRoles || []).includes(r)
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {(selectedEmp.membershipRoles || []).map(r => (
                          <span key={r} className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs">{r}</span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Role assignment (super admin only) */}
                  {isSuperAdmin && editMode && !OWNER_EMAILS.includes(selectedEmp.email) && (
                    <div>
                      <label className="block text-xs font-medium text-slate-500 mb-1">System Role</label>
                      <select
                        value={editData.role ?? selectedEmp.role}
                        onChange={e => setEditData(d => ({ ...d, role: e.target.value as Employee['role'] }))}
                        className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white"
                      >
                        {ROLE_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                  )}

                  {/* Notify button */}
                  {canEdit && (
                    <div>
                      {showNotifForm ? (
                        <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                          <input
                            type="text"
                            value={notifTitle}
                            onChange={e => setNotifTitle(e.target.value)}
                            placeholder="Notification title..."
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                          />
                          <textarea
                            value={notifMessage}
                            onChange={e => setNotifMessage(e.target.value)}
                            placeholder="Message..."
                            rows={2}
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                          />
                          <div className="flex gap-2">
                            <button onClick={() => setShowNotifForm(false)} className="flex-1 py-1.5 border border-slate-200 rounded-lg text-sm">Cancel</button>
                            <button onClick={sendNotification} className="flex-1 py-1.5 bg-blue-600 text-white rounded-lg text-sm">Send</button>
                          </div>
                        </div>
                      ) : (
                        <button onClick={() => setShowNotifForm(true)} className="text-sm text-blue-600 hover:text-blue-700 border border-blue-200 px-3 py-1.5 rounded-lg hover:bg-blue-50">
                          Send Private Notification
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'payroll' && canSeeSalary && (
                <div className="space-y-4">
                  {/* Salary breakdown */}
                  <div className="bg-slate-50 rounded-xl p-4">
                    <div className="font-medium text-slate-700 mb-3">Salary Structure</div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Gross Salary</span>
                        <span className="font-medium">৳{selectedEmp.salary.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Basic (60%)</span>
                        <span>৳{Math.round(selectedEmp.salary * 0.6).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>House Rent (20%)</span>
                        <span>৳{Math.round(selectedEmp.salary * 0.2).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Medical (10%)</span>
                        <span>৳{Math.round(selectedEmp.salary * 0.1).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>Other Allowances (10%)</span>
                        <span>৳{Math.round(selectedEmp.salary * 0.1).toLocaleString()}</span>
                      </div>
                    </div>
                    {editMode && (
                      <div className="mt-3">
                        <label className="block text-xs text-slate-500 mb-1">Gross Salary</label>
                        <input
                          type="number"
                          value={editData.salary ?? selectedEmp.salary}
                          onChange={e => setEditData(d => ({ ...d, salary: Number(e.target.value) }))}
                          className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white"
                        />
                      </div>
                    )}
                  </div>

                  {/* Adjustments */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="font-medium text-slate-700">Payroll Adjustments</div>
                      <button onClick={() => setShowAdjustForm(true)} className="text-xs text-blue-600 border border-blue-200 px-2 py-1 rounded-lg hover:bg-blue-50">
                        + Add Adjustment
                      </button>
                    </div>
                    {showAdjustForm && (
                      <div className="bg-slate-50 rounded-xl p-4 mb-3 space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <select value={adjustForm.type} onChange={e => setAdjustForm(f => ({ ...f, type: e.target.value }))}
                            className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white">
                            <option value="BONUS">Bonus</option>
                            <option value="DEDUCTION">Deduction</option>
                            <option value="ADVANCE">Advance</option>
                            <option value="COMMISSION">Commission (10%)</option>
                            <option value="PAYMENT">Payment Made</option>
                          </select>
                          <div className="flex gap-1">
                            <input type="number" value={adjustForm.amount} onChange={e => setAdjustForm(f => ({ ...f, amount: Number(e.target.value) }))}
                              placeholder="Amount" className="flex-1 border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white" />
                            <select value={adjustForm.currency} onChange={e => setAdjustForm(f => ({ ...f, currency: e.target.value }))}
                              className="border border-slate-200 rounded-lg px-2 py-1.5 text-sm text-slate-900 bg-white">
                              <option value="BDT">৳</option>
                              <option value="USD">$</option>
                            </select>
                          </div>
                        </div>
                        <input type="text" value={adjustForm.reason} onChange={e => setAdjustForm(f => ({ ...f, reason: e.target.value }))}
                          placeholder="Reason (required)..." className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white" />
                        <input type="month" value={adjustForm.month} onChange={e => setAdjustForm(f => ({ ...f, month: e.target.value }))}
                          placeholder="For month..." className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white" />
                        <div className="flex gap-2">
                          <button onClick={() => setShowAdjustForm(false)} className="flex-1 py-1.5 border border-slate-200 rounded-lg text-sm">Cancel</button>
                          <button onClick={addAdjustment} className="flex-1 py-1.5 bg-blue-600 text-white rounded-lg text-sm">Add</button>
                        </div>
                      </div>
                    )}
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {(selectedEmp.payrollAdjustments || []).length === 0 ? (
                        <div className="text-sm text-slate-400 text-center py-4">No adjustments yet</div>
                      ) : (
                        (selectedEmp.payrollAdjustments || []).map(adj => (
                          <div key={adj.id} className="flex justify-between items-center p-2 bg-slate-50 rounded-lg text-sm">
                            <div>
                              <span className={`text-xs font-medium ${adj.type === 'DEDUCTION' ? 'text-red-600' : 'text-green-600'}`}>{adj.type}</span>
                              <div className="text-slate-600">{adj.reason}</div>
                              <div className="text-xs text-slate-400">{adj.date} {adj.addedBy && `· by ${adj.addedBy}`}</div>
                            </div>
                            <div className={`font-semibold ${adj.type === 'DEDUCTION' ? 'text-red-600' : 'text-green-600'}`}>
                              {adj.type === 'DEDUCTION' ? '-' : '+'}{adj.currency === 'USD' ? '$' : '৳'}{adj.amount.toLocaleString()}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'performance' && (
                <div className="space-y-4">
                  <div className="bg-slate-50 rounded-xl p-4 text-center">
                    <div className={`text-4xl font-bold ${selectedEmp.points >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {selectedEmp.points >= 0 ? '+' : ''}{selectedEmp.points}
                    </div>
                    <div className="text-sm text-slate-500 mt-1">Lofi Member Points</div>
                  </div>
                  {editMode && (
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Adjust Points</label>
                      <input type="number" value={editData.points ?? selectedEmp.points}
                        onChange={e => setEditData(d => ({ ...d, points: Number(e.target.value) }))}
                        className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white" />
                    </div>
                  )}
                  <div>
                    <div className="font-medium text-slate-700 mb-2 text-sm">Recent History</div>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {(selectedEmp.performanceHistory || []).length === 0 ? (
                        <div className="text-sm text-slate-400 text-center py-4">No history yet</div>
                      ) : (
                        (selectedEmp.performanceHistory || []).slice(-10).reverse().map((entry, i) => (
                          <div key={i} className="flex justify-between items-center p-2 bg-slate-50 rounded text-sm">
                            <div>
                              <div className="text-slate-600">{entry.reason}</div>
                              <div className="text-xs text-slate-400">{entry.date}</div>
                            </div>
                            <span className={`font-semibold ${entry.change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {entry.change >= 0 ? '+' : ''}{entry.change}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'attendance' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-green-50 rounded-xl p-3 text-center">
                      <div className="text-2xl font-bold text-green-600">{presentDays}</div>
                      <div className="text-xs text-slate-500">Days Present</div>
                    </div>
                    <div className="bg-amber-50 rounded-xl p-3 text-center">
                      <div className="text-2xl font-bold text-amber-600">{lateDays}</div>
                      <div className="text-xs text-slate-500">Late Days</div>
                    </div>
                    <div className="bg-red-50 rounded-xl p-3 text-center">
                      <div className="text-2xl font-bold text-red-600">৳{Math.round(totalDeductions).toLocaleString()}</div>
                      <div className="text-xs text-slate-500">Deductions</div>
                    </div>
                  </div>
                  <div className="text-sm text-slate-500 text-center">See full attendance in Attendance Log</div>
                </div>
              )}

              {activeTab === 'security' && isSuperAdmin && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-2">Current Password</label>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm bg-slate-50 font-mono">
                        {showPassword ? selectedEmp.password : '••••••••••••'}
                      </div>
                      <button onClick={() => setShowPassword(p => !p)} className="text-slate-400 hover:text-slate-600 p-2 border border-slate-200 rounded-lg">
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {editMode && (
                      <div className="mt-2">
                        <label className="block text-xs text-slate-500 mb-1">New Password</label>
                        <input type="text" value={editData.password ?? ''}
                          onChange={e => setEditData(d => ({ ...d, password: e.target.value }))}
                          placeholder="Enter new password..."
                          className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white" />
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-2">Password History</label>
                    <div className="space-y-1">
                      {(selectedEmp.passwordHistory || []).map((p, i) => (
                        <div key={i} className="text-xs text-slate-500 font-mono bg-slate-50 px-3 py-1.5 rounded">
                          {showPassword ? p : '••••••••••••'}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'offboarding' && canEdit && (
                <div className="space-y-4">
                  <div className="text-sm text-slate-600">
                    Current Status: <span className={`font-medium ${selectedEmp.status === 'ACTIVE' ? 'text-green-600' : 'text-red-600'}`}>{selectedEmp.status}</span>
                  </div>
                  {editMode && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">Employment Status</label>
                        <select
                          value={editData.status ?? selectedEmp.status}
                          onChange={e => setEditData(d => ({ ...d, status: e.target.value as Employee['status'] }))}
                          className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white"
                        >
                          {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    </div>
                  )}
                  {selectedEmp.offboardingDetails && (
                    <div className="bg-slate-50 rounded-xl p-4 text-sm">
                      <div className="font-medium text-slate-700 mb-2">Exit Details</div>
                      <div className="space-y-1 text-slate-600">
                        {selectedEmp.offboardingDetails.exitDate && <div>Exit Date: {selectedEmp.offboardingDetails.exitDate}</div>}
                        {selectedEmp.offboardingDetails.reason && <div>Reason: {selectedEmp.offboardingDetails.reason}</div>}
                        {selectedEmp.offboardingDetails.type && <div>Type: {selectedEmp.offboardingDetails.type}</div>}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Employee Modal */}
      {showAddForm && isAdmin && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-slate-800">Add New Employee</h3>
              <button onClick={() => setShowAddForm(false)} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
            </div>
            <AddEmployeeForm
              onAdd={(emp) => { onAdd(emp); setShowAddForm(false); }}
              onCancel={() => setShowAddForm(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function AddEmployeeForm({ onAdd, onCancel }: { onAdd: (emp: Partial<Employee>) => void; onCancel: () => void }) {
  const [form, setForm] = useState({
    name: '', email: '', designation: '', department: '', employeeNumber: '', salary: 0,
    joiningDate: new Date().toISOString().split('T')[0], phone: '', nid: '', role: 'EMPLOYEE', status: 'ACTIVE',
  });

  function generatePassword(name: string) {
    const first = name.split(' ')[0].toLowerCase();
    return `${first}+lofi@1234`;
  }

  function handleSubmit() {
    if (!form.name || !form.email || !form.employeeNumber) {
      alert('Name, Email, and Employee Number are required');
      return;
    }
    const password = generatePassword(form.name);
    onAdd({
      ...form,
      salary: Number(form.salary),
      password,
      membershipRoles: [],
      points: 0,
      leaveBalance: 10,
      sickLeaveBalance: 14,
      casualLeaveBalance: 5,
      status: form.status as Employee['status'],
      role: form.role as Employee['role'],
      payrollAdjustments: [],
      performanceHistory: [],
      passwordHistory: [password],
    });
  }

  return (
    <div className="space-y-3">
      {[
        { label: 'Full Name *', field: 'name' },
        { label: 'Email *', field: 'email', type: 'email' },
        { label: 'Employee Number *', field: 'employeeNumber' },
        { label: 'Designation', field: 'designation' },
        { label: 'Department', field: 'department' },
        { label: 'Phone', field: 'phone' },
        { label: 'NID/Passport', field: 'nid' },
        { label: 'Salary (BDT)', field: 'salary', type: 'number' },
        { label: 'Joining Date', field: 'joiningDate', type: 'date' },
      ].map(({ label, field, type }) => (
        <div key={field}>
          <label className="block text-xs font-medium text-slate-700 mb-1">{label}</label>
          <input
            type={type || 'text'}
            value={String(form[field as keyof typeof form])}
            onChange={e => setForm(f => ({ ...f, [field]: e.target.value }))}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
          />
        </div>
      ))}
      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
        <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
          className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white">
          {['ADMIN', 'HR', 'PM', 'TEAM_LEAD', 'EMPLOYEE', 'INTERN'].map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <div className="text-xs text-slate-400">Password will be set to: {form.name ? `${form.name.split(' ')[0].toLowerCase()}+lofi@1234` : '[firstname]+lofi@1234'}</div>
      <div className="flex gap-2 pt-2">
        <button onClick={onCancel} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm">Cancel</button>
        <button onClick={handleSubmit} className="flex-1 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">Add Employee</button>
      </div>
    </div>
  );
}
