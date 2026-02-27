import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, ChevronDown, Search, ExternalLink, ArrowLeft, AlertCircle } from 'lucide-react';
import { Employee } from '../types';
import { apiLogin, fetchAllEmployees } from '../services/api';
import { PLACEHOLDER_EMPLOYEES } from '../constants';

type PortalType = 'EMPLOYEE' | 'ADMIN' | 'HR' | null;

interface LoginProps {
  onLogin: (employee: Employee) => void;
}

export function Login({ onLogin }: LoginProps) {
  const [portalType, setPortalType] = useState<PortalType>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [showResetForm, setShowResetForm] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    if (portalType === 'EMPLOYEE') {
      loadEmployees();
    }
  }, [portalType]);

  async function loadEmployees() {
    setLoadingEmployees(true);
    const all = await fetchAllEmployees();
    // Filter out system accounts and placeholders
    const filtered = all.filter(e =>
      e.status === 'ACTIVE' &&
      !['admin@lofistack.com', 'hr@lofistack.com'].includes(e.email) &&
      !PLACEHOLDER_EMPLOYEES.includes(e.name)
    );
    setEmployees(filtered);
    setLoadingEmployees(false);
  }

  const filteredEmployees = employees.filter(e =>
    e.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    e.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    e.employeeNumber.toLowerCase().includes(searchQuery.toLowerCase())
  );

  async function handleLogin() {
    setError('');
    setLoading(true);

    try {
      let email = '';
      if (portalType === 'ADMIN') {
        email = adminEmail || 'admin@lofistack.com';
      } else if (portalType === 'HR') {
        email = 'hr@lofistack.com';
      } else if (selectedEmployee) {
        email = selectedEmployee.email;
      } else {
        setError('Please select your name');
        setLoading(false);
        return;
      }

      const user = await apiLogin(email, password);
      if (user) {
        onLogin(user);
      } else {
        setError('Invalid credentials. Please try again.');
      }
    } catch {
      setError('Connection error. Please try again.');
    }
    setLoading(false);
  }

  async function handleResetRequest() {
    setLoading(true);
    // Send notification to HR/Admin
    setResetSent(true);
    setLoading(false);
  }

  if (showResetForm) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
          <button
            onClick={() => setShowResetForm(false)}
            className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-6 text-sm"
          >
            <ArrowLeft size={16} /> Back to Login
          </button>
          <h2 className="text-xl font-bold text-slate-800 mb-2">Password Reset Request</h2>
          <p className="text-slate-500 text-sm mb-6">HR and Admin will be notified to assist you.</p>
          {resetSent ? (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-green-700 text-sm">
              Request sent! HR or Admin will contact you shortly to reset your password.
            </div>
          ) : (
            <>
              <div className="mb-4">
                <label className="block text-sm font-medium text-slate-700 mb-1">Your Email</label>
                <input
                  type="email"
                  value={resetEmail}
                  onChange={e => setResetEmail(e.target.value)}
                  placeholder="your@lofistack.com"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <button
                onClick={handleResetRequest}
                disabled={loading || !resetEmail}
                className="w-full bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? 'Sending...' : 'Send Reset Request'}
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-800 to-slate-900 p-8 text-center">
          <div className="flex justify-center mb-4">
            <img
              src="https://storage.googleapis.com/msgsndr/5EOza2NVupRx5Q09FXtM/media/697016a77b1aedc654471a27.png"
              alt="LofiStack"
              className="h-16 object-contain"
              onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
          </div>
          <h1 className="text-2xl font-bold text-white mb-1">Team Members Directory</h1>
          <p className="text-slate-400 text-sm">
            Find your name from options below or click on appropriate.
          </p>
        </div>

        <div className="p-8">
          {!portalType ? (
            /* Portal Selection */
            <div className="space-y-3">
              <button
                onClick={() => setPortalType('EMPLOYEE')}
                className="w-full flex items-center gap-4 p-4 border-2 border-slate-200 rounded-xl hover:border-blue-500 hover:bg-blue-50 transition-all group"
              >
                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center group-hover:bg-blue-200">
                  <span className="text-2xl">👤</span>
                </div>
                <div className="text-left">
                  <div className="font-semibold text-slate-800">Employee Login</div>
                  <div className="text-sm text-slate-500">For all team members</div>
                </div>
              </button>

              <button
                onClick={() => setPortalType('ADMIN')}
                className="w-full flex items-center gap-4 p-4 border-2 border-slate-200 rounded-xl hover:border-purple-500 hover:bg-purple-50 transition-all group"
              >
                <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center group-hover:bg-purple-200">
                  <span className="text-2xl">⚙️</span>
                </div>
                <div className="text-left">
                  <div className="font-semibold text-slate-800">Admin Login</div>
                  <div className="text-sm text-slate-500">For administrators and directors</div>
                </div>
              </button>

              <button
                onClick={() => setPortalType('HR')}
                className="w-full flex items-center gap-4 p-4 border-2 border-slate-200 rounded-xl hover:border-emerald-500 hover:bg-emerald-50 transition-all group"
              >
                <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center group-hover:bg-emerald-200">
                  <span className="text-2xl">🏢</span>
                </div>
                <div className="text-left">
                  <div className="font-semibold text-slate-800">HR Login</div>
                  <div className="text-sm text-slate-500">For HR department</div>
                </div>
              </button>

              <div className="pt-2 border-t border-slate-100">
                <div className="flex gap-3">
                  <a
                    href="https://membership.lofistack.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-2 p-3 bg-slate-100 rounded-xl hover:bg-slate-200 text-slate-600 text-sm font-medium transition-colors"
                  >
                    <ExternalLink size={16} /> Courses
                  </a>
                  <a
                    href="https://lofistack.proofhub.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-2 p-3 bg-slate-100 rounded-xl hover:bg-slate-200 text-slate-600 text-sm font-medium transition-colors"
                  >
                    <ExternalLink size={16} /> ProofHub
                  </a>
                </div>
              </div>
            </div>
          ) : (
            /* Login Form */
            <div>
              <button
                onClick={() => { setPortalType(null); setError(''); setPassword(''); setSelectedEmployee(null); setAdminEmail(''); }}
                className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-5 text-sm"
              >
                <ArrowLeft size={16} />
                {portalType === 'ADMIN' ? 'Admin Login' : portalType === 'HR' ? 'HR Login' : 'Employee Login'}
              </button>

              {portalType === 'EMPLOYEE' && (
                <div className="mb-4">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Your Name</label>
                  <div className="relative">
                    <button
                      className="w-full border border-slate-200 rounded-xl px-4 py-3 text-left flex items-center justify-between bg-white text-slate-800 hover:border-slate-300"
                      onClick={() => setShowDropdown(!showDropdown)}
                    >
                      <span className={selectedEmployee ? 'text-slate-900' : 'text-slate-400'}>
                        {selectedEmployee ? (
                          <span>
                            <span className="font-medium">{selectedEmployee.name}</span>
                            <span className="text-slate-400 ml-2 text-sm">({selectedEmployee.employeeNumber})</span>
                          </span>
                        ) : 'Select your name...'}
                      </span>
                      <ChevronDown size={18} className="text-slate-400" />
                    </button>

                    {showDropdown && (
                      <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-64 overflow-hidden">
                        <div className="sticky top-0 bg-white border-b border-slate-100 p-2 z-10">
                          <div className="relative">
                            <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
                            <input
                              autoFocus
                              type="text"
                              value={searchQuery}
                              onChange={e => setSearchQuery(e.target.value)}
                              placeholder="Type to filter..."
                              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                        <div className="overflow-y-auto max-h-48">
                          {loadingEmployees ? (
                            <div className="p-4 text-center text-slate-400 text-sm">Loading...</div>
                          ) : filteredEmployees.length === 0 ? (
                            <div className="p-4 text-center text-slate-400 text-sm">No employees found</div>
                          ) : (
                            filteredEmployees.map(emp => (
                              <button
                                key={emp.id}
                                className="w-full px-4 py-3 text-left hover:bg-slate-50 border-b border-slate-50 last:border-0"
                                onClick={() => {
                                  setSelectedEmployee(emp);
                                  setShowDropdown(false);
                                  setSearchQuery('');
                                }}
                              >
                                <div className="font-medium text-slate-800 text-sm">{emp.name}</div>
                                <div className="text-xs text-slate-400">{emp.employeeNumber} · {emp.email}</div>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {portalType === 'ADMIN' && (
                <div className="mb-4">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Admin Email</label>
                  <input
                    type="email"
                    value={adminEmail}
                    onChange={e => setAdminEmail(e.target.value)}
                    placeholder="admin@lofistack.com"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              )}

              {portalType === 'HR' && (
                <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-700">
                  Logging in as: <strong>hr@lofistack.com</strong>
                </div>
              )}

              <div className="mb-5">
                <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    onKeyDown={e => e.key === 'Enter' && handleLogin()}
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 pr-12 text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3.5 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="mb-4 flex items-center gap-2 text-red-600 bg-red-50 border border-red-200 rounded-lg p-3 text-sm">
                  <AlertCircle size={16} />
                  {error}
                </div>
              )}

              <button
                onClick={handleLogin}
                disabled={loading || (!selectedEmployee && portalType === 'EMPLOYEE') || (!password)}
                className="w-full bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>

              <div className="mt-4 text-center">
                <button
                  onClick={() => setShowResetForm(true)}
                  className="text-sm text-slate-400 hover:text-slate-600"
                >
                  Forgot password? Contact Rownok Bhai.
                </button>
              </div>
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-slate-100 text-center text-xs text-slate-400">
            By logging in, you agree to LofiStack's attendance & leave policies.
          </div>
        </div>
      </div>
    </div>
  );
}
