import React, { useState, useMemo } from 'react';
import { DollarSign, TrendingUp, TrendingDown, Plus, Download, Search, ChevronUp, ChevronDown, Eye, EyeOff } from 'lucide-react';
import { Employee, Transaction, Client, PayrollEntry, PayrollAdjustment } from '../types';
import { FINANCE_ACCESS_EMAILS, OWNER_EMAILS } from '../constants';
import { downloadCSV } from '../utils/csvExport';

interface FinanceModuleProps {
  currentEmployee: Employee;
  employees: Employee[];
  transactions: Transaction[];
  clients: Client[];
  payrollEntries: PayrollEntry[];
  onAddTransaction: (t: Omit<Transaction, 'id' | 'createdAt'>) => Promise<void>;
  onAddAdjustment: (empId: string, adj: Omit<PayrollAdjustment, 'id' | 'createdAt'>) => Promise<void>;
  onUpdateSalary: (empId: string, grossSalary: number) => Promise<void>;
}

type SortKey = 'name' | 'gross' | 'basic' | 'net' | 'deductions';
type SortDir = 'asc' | 'desc';

export function FinanceModule({
  currentEmployee,
  employees,
  transactions,
  clients,
  payrollEntries,
  onAddTransaction,
  onAddAdjustment,
  onUpdateSalary,
}: FinanceModuleProps) {
  const [activeTab, setActiveTab] = useState<'payroll' | 'transactions' | 'clients' | 'adjustments'>('payroll');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [showSalaries, setShowSalaries] = useState(true);
  const [selectedEmployee, setSelectedEmployee] = useState<string | null>(null);
  const [newAdj, setNewAdj] = useState({ type: 'BONUS' as PayrollAdjustment['type'], amount: '', note: '', month: '' });
  const [newTx, setNewTx] = useState({ clientId: '', amount: '', type: 'INFLOW' as Transaction['type'], description: '', date: '' });
  const [editSalary, setEditSalary] = useState<{ empId: string; value: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [txSearch, setTxSearch] = useState('');
  const [txMonth, setTxMonth] = useState('');

  const canViewFinance = FINANCE_ACCESS_EMAILS.includes(currentEmployee.email);
  const canEdit = ['ADMIN', 'HR'].includes(currentEmployee.role) || OWNER_EMAILS.includes(currentEmployee.email);

  // Filter out placeholder/system employees
  const realEmployees = employees.filter(e =>
    !['admin@lofistack.com', 'hr@lofistack.com'].includes(e.email) &&
    !['Super Admin', 'Senior Dev', 'Marketing Lead', 'HR Department', 'Intern Dev', 'Project Manager', 'Tech Lead'].includes(e.name)
  );

  const filteredEmployees = useMemo(() => {
    let list = realEmployees.filter(e =>
      e.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.email.toLowerCase().includes(searchQuery.toLowerCase())
    );
    list = list.sort((a, b) => {
      let aVal: number | string = 0;
      let bVal: number | string = 0;
      switch (sortKey) {
        case 'name': aVal = a.name; bVal = b.name; break;
        case 'gross': aVal = a.salary || 0; bVal = b.salary || 0; break;
        case 'basic': aVal = (a.salary || 0) * 0.6; bVal = (b.salary || 0) * 0.6; break;
        case 'net': aVal = a.salary || 0; bVal = b.salary || 0; break;
        case 'deductions': aVal = 0; bVal = 0; break;
      }
      const cmp = typeof aVal === 'string' ? aVal.localeCompare(bVal as string) : (aVal as number) - (bVal as number);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [realEmployees, searchQuery, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  }

  function SortIcon({ k }: { k: SortKey }) {
    if (sortKey !== k) return null;
    return sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />;
  }

  function formatCurrency(amount: number) {
    return `৳${amount.toLocaleString('en-BD')}`;
  }

  const payrollForEmployee = (emp: Employee) => {
    const entry = payrollEntries.find(p => p.employeeId === emp.id);
    const gross = emp.salary || 0;
    const basic = gross * 0.6;
    const houseRent = gross * 0.2;
    const medical = gross * 0.1;
    const other = gross * 0.1;
    const adjustments = emp.payrollAdjustments || [];
    const bonuses = adjustments.filter(a => a.type === 'BONUS').reduce((s, a) => s + a.amount, 0);
    const deductions = adjustments.filter(a => a.type === 'DEDUCTION').reduce((s, a) => s + a.amount, 0);
    const commissions = adjustments.filter(a => a.type === 'COMMISSION').reduce((s, a) => s + a.amount, 0);
    const net = gross + bonuses + commissions - deductions;
    return { gross, basic, houseRent, medical, other, bonuses, deductions, commissions, net, adjustments };
  };

  async function handleAddAdjustment() {
    if (!selectedEmployee || !newAdj.amount || !newAdj.note) return;
    setSaving(true);
    try {
      await onAddAdjustment(selectedEmployee, {
        type: newAdj.type,
        amount: Number(newAdj.amount),
        reason: newAdj.note,
        note: newAdj.note,
        month: newAdj.month || new Date().toISOString().slice(0, 7),
        addedBy: currentEmployee.email,
        date: new Date().toISOString().split('T')[0],
      });
      setNewAdj({ type: 'BONUS', amount: '', note: '', month: '' });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSalary() {
    if (!editSalary || !editSalary.value) return;
    setSaving(true);
    try {
      await onUpdateSalary(editSalary.empId, Number(editSalary.value));
      setEditSalary(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddTransaction() {
    if (!newTx.amount || !newTx.description || !newTx.date) return;
    setSaving(true);
    try {
      await onAddTransaction({
        clientId: newTx.clientId || undefined,
        amount: Number(newTx.amount),
        type: newTx.type,
        description: newTx.description,
        date: newTx.date,
        addedBy: currentEmployee.email,
      });
      setNewTx({ clientId: '', amount: '', type: 'INFLOW', description: '', date: '' });
    } finally {
      setSaving(false);
    }
  }

  // Transaction summaries
  const filteredTx = transactions.filter(t => {
    const matchSearch = t.description.toLowerCase().includes(txSearch.toLowerCase()) ||
      clients.find(c => c.id === t.clientId)?.name.toLowerCase().includes(txSearch.toLowerCase());
    const matchMonth = txMonth ? t.date.startsWith(txMonth) : true;
    return matchSearch && matchMonth;
  });
  const totalIncome = filteredTx.filter(t => t.type === 'INFLOW' || t.type === 'INCOME').reduce((s, t) => s + t.amount, 0);
  const totalExpense = filteredTx.filter(t => t.type === 'OUTFLOW' || t.type === 'EXPENSE').reduce((s, t) => s + t.amount, 0);
  const netBalance = totalIncome - totalExpense;

  function exportPayroll() {
    const rows = filteredEmployees.map(emp => {
      const p = payrollForEmployee(emp);
      return {
        Name: emp.name,
        Email: emp.email,
        Role: emp.role,
        'Gross Salary': p.gross,
        'Basic (60%)': p.basic,
        'House Rent (20%)': p.houseRent,
        'Medical (10%)': p.medical,
        'Other (10%)': p.other,
        'Bonuses': p.bonuses,
        'Commissions': p.commissions,
        'Deductions': p.deductions,
        'Net Salary': p.net,
      };
    });
    downloadCSV(rows, `payroll_${new Date().toISOString().slice(0, 10)}.csv`);
  }

  if (!canViewFinance) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mb-4">
          <EyeOff size={24} className="text-red-400" />
        </div>
        <h3 className="text-lg font-semibold text-slate-700 mb-2">Access Restricted</h3>
        <p className="text-sm text-slate-400">You don't have permission to view financial data.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800">Finance</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setShowSalaries(s => !s)}
            className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 px-2 py-1 border border-slate-200 rounded-lg"
          >
            {showSalaries ? <EyeOff size={12} /> : <Eye size={12} />}
            {showSalaries ? 'Hide' : 'Show'} Salaries
          </button>
          {activeTab === 'payroll' && (
            <button onClick={exportPayroll} className="flex items-center gap-1 text-xs text-blue-600 px-2 py-1 border border-blue-200 rounded-lg hover:bg-blue-50">
              <Download size={12} /> Export
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200 overflow-x-auto">
        {[
          { id: 'payroll', label: 'Payroll' },
          { id: 'transactions', label: 'Transactions' },
          { id: 'clients', label: 'Clients' },
          { id: 'adjustments', label: 'Adjustments' },
        ].map(t => (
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

      {/* Payroll Tab */}
      {activeTab === 'payroll' && (
        <div className="space-y-3">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search employees..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-4 py-2 border border-slate-200 rounded-lg text-sm text-slate-900 bg-white"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  {[
                    { key: 'name', label: 'Employee' },
                    { key: 'gross', label: 'Gross' },
                    { key: 'basic', label: 'Basic (60%)' },
                    { key: 'net', label: 'Net' },
                  ].map(col => (
                    <th
                      key={col.key}
                      onClick={() => toggleSort(col.key as SortKey)}
                      className="text-left text-xs font-medium text-slate-500 pb-2 pr-4 cursor-pointer hover:text-slate-700 select-none"
                    >
                      <span className="flex items-center gap-1">
                        {col.label}
                        <SortIcon k={col.key as SortKey} />
                      </span>
                    </th>
                  ))}
                  {canEdit && <th className="text-left text-xs font-medium text-slate-500 pb-2">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.map(emp => {
                  const p = payrollForEmployee(emp);
                  const isEditing = editSalary?.empId === emp.id;
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-4">
                        <div className="font-medium text-slate-800">{emp.name}</div>
                        <div className="text-xs text-slate-400">{emp.role}</div>
                      </td>
                      <td className="py-2.5 pr-4">
                        {showSalaries ? (
                          isEditing ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                value={editSalary.value}
                                onChange={e => setEditSalary(s => s ? { ...s, value: e.target.value } : null)}
                                className="w-24 border border-blue-300 rounded px-2 py-0.5 text-xs text-slate-900 bg-white"
                              />
                              <button onClick={handleSaveSalary} disabled={saving} className="text-xs text-blue-600 hover:underline">Save</button>
                              <button onClick={() => setEditSalary(null)} className="text-xs text-slate-400 hover:underline">Cancel</button>
                            </div>
                          ) : (
                            <span className="text-slate-700">{formatCurrency(p.gross)}</span>
                          )
                        ) : (
                          <span className="text-slate-300">••••••</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600">
                        {showSalaries ? formatCurrency(p.basic) : <span className="text-slate-300">••••</span>}
                      </td>
                      <td className="py-2.5 pr-4">
                        {showSalaries ? (
                          <span className={p.net >= p.gross ? 'text-green-600' : 'text-orange-600'}>
                            {formatCurrency(p.net)}
                          </span>
                        ) : <span className="text-slate-300">••••</span>}
                      </td>
                      {canEdit && (
                        <td className="py-2.5">
                          {!isEditing && (
                            <button
                              onClick={() => setEditSalary({ empId: emp.id, value: String(p.gross) })}
                              className="text-xs text-blue-600 hover:underline"
                            >
                              Edit
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Transactions Tab */}
      {activeTab === 'transactions' && (
        <div className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-green-50 rounded-xl p-3">
              <div className="flex items-center gap-1 text-green-600 text-xs mb-1"><TrendingUp size={12} /> Income</div>
              <div className="text-lg font-bold text-green-700">{formatCurrency(totalIncome)}</div>
            </div>
            <div className="bg-red-50 rounded-xl p-3">
              <div className="flex items-center gap-1 text-red-600 text-xs mb-1"><TrendingDown size={12} /> Expense</div>
              <div className="text-lg font-bold text-red-700">{formatCurrency(totalExpense)}</div>
            </div>
            <div className={`rounded-xl p-3 ${netBalance >= 0 ? 'bg-blue-50' : 'bg-orange-50'}`}>
              <div className={`flex items-center gap-1 text-xs mb-1 ${netBalance >= 0 ? 'text-blue-600' : 'text-orange-600'}`}>
                <DollarSign size={12} /> Net
              </div>
              <div className={`text-lg font-bold ${netBalance >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>
                {formatCurrency(Math.abs(netBalance))}
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search transactions..."
                value={txSearch}
                onChange={e => setTxSearch(e.target.value)}
                className="w-full pl-8 pr-4 py-2 border border-slate-200 rounded-lg text-sm text-slate-900 bg-white"
              />
            </div>
            <input
              type="month"
              value={txMonth}
              onChange={e => setTxMonth(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
            />
          </div>

          {/* Add Transaction */}
          {canEdit && (
            <div className="bg-slate-50 rounded-xl p-4 space-y-3">
              <h4 className="text-sm font-medium text-slate-700">Add Transaction</h4>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newTx.type}
                  onChange={e => setNewTx(t => ({ ...t, type: e.target.value as Transaction['type'] }))}
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                >
                  <option value="INFLOW">Income / Inflow</option>
                  <option value="OUTFLOW">Expense / Outflow</option>
                </select>
                <input
                  type="number"
                  placeholder="Amount (BDT)"
                  value={newTx.amount}
                  onChange={e => setNewTx(t => ({ ...t, amount: e.target.value }))}
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                />
                <input
                  type="date"
                  value={newTx.date}
                  onChange={e => setNewTx(t => ({ ...t, date: e.target.value }))}
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                />
                <select
                  value={newTx.clientId}
                  onChange={e => setNewTx(t => ({ ...t, clientId: e.target.value }))}
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                >
                  <option value="">No client</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input
                  type="text"
                  placeholder="Description"
                  value={newTx.description}
                  onChange={e => setNewTx(t => ({ ...t, description: e.target.value }))}
                  className="col-span-2 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                />
              </div>
              <button
                onClick={handleAddTransaction}
                disabled={saving || !newTx.amount || !newTx.description || !newTx.date}
                className="w-full py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? 'Adding...' : 'Add Transaction'}
              </button>
            </div>
          )}

          {/* Transactions list */}
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {filteredTx.sort((a, b) => b.date.localeCompare(a.date)).map(tx => {
              const client = clients.find(c => c.id === tx.clientId);
              return (
                <div key={tx.id} className="bg-white rounded-xl border border-slate-200 p-3 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-slate-800">{tx.description}</div>
                    <div className="text-xs text-slate-400">{tx.date}{client ? ` · ${client.name}` : ''}</div>
                  </div>
                  <div className={`text-sm font-bold ${(tx.type === 'INFLOW' || tx.type === 'INCOME') ? 'text-green-600' : 'text-red-600'}`}>
                    {(tx.type === 'INFLOW' || tx.type === 'INCOME') ? '+' : '-'}{formatCurrency(tx.amount)}
                  </div>
                </div>
              );
            })}
            {filteredTx.length === 0 && (
              <div className="text-center py-8 text-slate-400 text-sm">No transactions found</div>
            )}
          </div>
        </div>
      )}

      {/* Clients Tab */}
      {activeTab === 'clients' && (
        <div className="space-y-3">
          {clients.map(client => {
            const clientTx = transactions.filter(t => t.clientId === client.id);
            const clientRevenue = clientTx.filter(t => t.type === 'INCOME').reduce((s, t) => s + t.amount, 0);
            return (
              <div key={client.id} className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-slate-800">{client.name}</div>
                    <div className="text-xs text-slate-400">{client.country || 'International'}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-green-700">{formatCurrency(clientRevenue)}</div>
                    <div className="text-xs text-slate-400">{clientTx.length} transactions</div>
                  </div>
                </div>
                {client.contactEmail && (
                  <div className="mt-1 text-xs text-slate-400">{client.contactEmail}</div>
                )}
              </div>
            );
          })}
          {clients.length === 0 && (
            <div className="text-center py-8 text-slate-400 text-sm">No clients configured</div>
          )}
        </div>
      )}

      {/* Adjustments Tab */}
      {activeTab === 'adjustments' && (
        <div className="space-y-4">
          {canEdit && (
            <div className="bg-slate-50 rounded-xl p-4 space-y-3">
              <h4 className="text-sm font-medium text-slate-700">Add Salary Adjustment</h4>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={selectedEmployee || ''}
                  onChange={e => setSelectedEmployee(e.target.value)}
                  className="col-span-2 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                >
                  <option value="">Select employee...</option>
                  {realEmployees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
                <select
                  value={newAdj.type}
                  onChange={e => setNewAdj(a => ({ ...a, type: e.target.value as PayrollAdjustment['type'] }))}
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                >
                  <option value="BONUS">Bonus</option>
                  <option value="DEDUCTION">Deduction</option>
                  <option value="COMMISSION">Commission</option>
                  <option value="ADVANCE">Advance</option>
                </select>
                <input
                  type="number"
                  placeholder="Amount (BDT)"
                  value={newAdj.amount}
                  onChange={e => setNewAdj(a => ({ ...a, amount: e.target.value }))}
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                />
                <input
                  type="month"
                  value={newAdj.month}
                  onChange={e => setNewAdj(a => ({ ...a, month: e.target.value }))}
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                />
                <input
                  type="text"
                  placeholder="Note / Reason (required)"
                  value={newAdj.note}
                  onChange={e => setNewAdj(a => ({ ...a, note: e.target.value }))}
                  className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                />
              </div>
              <button
                onClick={handleAddAdjustment}
                disabled={saving || !selectedEmployee || !newAdj.amount || !newAdj.note}
                className="w-full py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Add Adjustment'}
              </button>
            </div>
          )}

          {/* List adjustments from employees' payrollAdjustments */}
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {realEmployees.flatMap(emp =>
              (emp.payrollAdjustments || []).map(adj => ({
                ...adj,
                empName: emp.name,
                empId: emp.id,
              }))
            ).sort((a, b) => (b.createdAt || b.date || '').localeCompare(a.createdAt || a.date || '')).map((adj, i) => (
              <div key={`${adj.empId}-${i}`} className="bg-white rounded-xl border border-slate-200 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-slate-800">{adj.empName}</div>
                    <div className="text-xs text-slate-500">{adj.reason || adj.note}</div>
                    <div className="text-xs text-slate-400">{adj.month || adj.date} · by {adj.addedBy || 'Admin'}</div>
                  </div>
                  <div className={`text-sm font-bold ${
                    adj.type === 'BONUS' || adj.type === 'COMMISSION' ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {adj.type === 'BONUS' || adj.type === 'COMMISSION' ? '+' : '-'}৳{adj.amount.toLocaleString()}
                    <div className="text-xs font-normal text-right text-slate-400">{adj.type}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
