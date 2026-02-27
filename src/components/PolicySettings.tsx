import React, { useState } from 'react';
import { Settings, Plus, Trash2, Calendar } from 'lucide-react';
import { PolicyConfig, Holiday } from '../types';

interface PolicySettingsProps {
  policyConfig: PolicyConfig;
  onSave: (config: PolicyConfig) => void;
  canEdit: boolean;
}

export function PolicySettings({ policyConfig, onSave, canEdit }: PolicySettingsProps) {
  const [config, setConfig] = useState(policyConfig);
  const [newRule, setNewRule] = useState('');
  const [newHoliday, setNewHoliday] = useState({ name: '', date: '', endDate: '', type: 'NATIONAL' as Holiday['type'] });
  const [showHolidayForm, setShowHolidayForm] = useState(false);
  const [activeSection, setActiveSection] = useState<'shifts' | 'points' | 'leave' | 'breaks' | 'rules' | 'holidays'>('shifts');

  function update<K extends keyof PolicyConfig>(key: K, value: PolicyConfig[K]) {
    setConfig(c => ({ ...c, [key]: value }));
  }

  function addRule() {
    if (!newRule.trim()) return;
    setConfig(c => ({ ...c, customRules: [...c.customRules, newRule.trim()] }));
    setNewRule('');
  }

  function removeRule(index: number) {
    setConfig(c => ({ ...c, customRules: c.customRules.filter((_, i) => i !== index) }));
  }

  function addHoliday() {
    if (!newHoliday.name || !newHoliday.date) return;
    const holiday: Holiday = {
      id: `H_${Date.now()}`,
      ...newHoliday,
      endDate: newHoliday.endDate || undefined,
    };
    setConfig(c => ({ ...c, holidays: [...(c.holidays || []), holiday] }));
    setNewHoliday({ name: '', date: '', endDate: '', type: 'NATIONAL' });
    setShowHolidayForm(false);
  }

  function removeHoliday(id: string) {
    setConfig(c => ({ ...c, holidays: (c.holidays || []).filter(h => h.id !== id) }));
  }

  const sections = [
    { id: 'shifts', label: 'Shift & Time' },
    { id: 'points', label: 'Points' },
    { id: 'leave', label: 'Leave Policy' },
    { id: 'breaks', label: 'Breaks & OT' },
    { id: 'rules', label: 'Custom Rules' },
    { id: 'holidays', label: 'Holiday Calendar' },
  ];

  function InputField({ label, field, type = 'number', unit = '' }: { label: string; field: keyof PolicyConfig; type?: string; unit?: string }) {
    return (
      <div>
        <label className="block text-xs font-medium text-slate-500 mb-1">{label}</label>
        <div className="flex items-center gap-2">
          <input
            type={type}
            value={String(config[field])}
            onChange={e => update(field, (type === 'number' ? Number(e.target.value) : e.target.value) as PolicyConfig[typeof field])}
            disabled={!canEdit}
            className="flex-1 border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white disabled:bg-slate-50"
          />
          {unit && <span className="text-xs text-slate-400">{unit}</span>}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800">Policy Settings</h2>
        {canEdit && (
          <button
            onClick={() => onSave(config)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
          >
            Save Changes
          </button>
        )}
      </div>

      {/* Section tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {sections.map(s => (
          <button
            key={s.id}
            onClick={() => setActiveSection(s.id as typeof activeSection)}
            className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px whitespace-nowrap ${
              activeSection === s.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        {activeSection === 'shifts' && (
          <div className="grid grid-cols-2 gap-4">
            <InputField label="Shift Start Hour (24h)" field="shiftStartHour" />
            <InputField label="Shift Start Minute" field="shiftStartMinute" />
            <InputField label="Late Grace Period" field="lateGraceMinutes" unit="minutes" />
            <InputField label="Working Days Per Month" field="workingDaysPerMonth" unit="days" />
            <div className="col-span-2 bg-blue-50 rounded-lg p-3 text-xs text-blue-700">
              <strong>Current Setting:</strong> Shift starts at {config.shiftStartHour}:{String(config.shiftStartMinute).padStart(2, '0')} (Dhaka Time).
              Late penalty begins at {config.shiftStartHour}:{String(config.shiftStartMinute + config.lateGraceMinutes + 1).padStart(2, '0')}.
            </div>
          </div>
        )}

        {activeSection === 'points' && (
          <div className="grid grid-cols-2 gap-4">
            <InputField label="Points: On Time" field="pointsOnTime" />
            <InputField label="Points: Late 25%" field="pointsLate25" />
            <InputField label="Points: Late 50%" field="pointsLate50" />
            <InputField label="Points: Late 75%" field="pointsLate75" />
            <InputField label="Points: Unpaid (100%)" field="pointsUnpaid" />
            <InputField label="Points: Absent" field="pointsAbsent" />
            <InputField label="Points: Leave Approved" field="pointsLeaveApproved" />
            <InputField label="Points: Break Exceeded" field="pointsBreakExceeded" />
            <InputField label="Points: Overtime Approved" field="pointsOvertime" />
          </div>
        )}

        {activeSection === 'leave' && (
          <div className="grid grid-cols-2 gap-4">
            <InputField label="Paid Leave Per Year" field="paidLeavePerYear" unit="days" />
            <InputField label="Sick Leave Per Year" field="sickLeavePerYear" unit="days" />
            <InputField label="Casual Leave Per Year" field="casualLeavePerYear" unit="days" />
            <InputField label="Advance Notice for Planned Leave" field="urgentLeaveLeadDays" unit="working days" />
            <div className="col-span-2 bg-amber-50 rounded-lg p-3 text-xs text-amber-700">
              <strong>Leave Encashment Formula:</strong> Unused Paid Leave × (Monthly Basic Salary / {config.workingDaysPerMonth} working days)
              <br />Monthly Basic Salary = 60% of Gross Salary
            </div>
          </div>
        )}

        {activeSection === 'breaks' && (
          <div className="grid grid-cols-2 gap-4">
            <InputField label="Max Break Per Day" field="maxBreakMinutes" unit="minutes" />
            <InputField label="Overtime Threshold" field="overtimeThresholdMinutes" unit="minutes" />
            <div className="col-span-2 bg-slate-50 rounded-lg p-3 text-xs text-slate-600">
              <strong>Break Policy:</strong> 1 hour dinner (fixed) + 30 min extra = {config.maxBreakMinutes} min total max.
              Overtime starts after {Math.floor(config.overtimeThresholdMinutes / 60)}h {config.overtimeThresholdMinutes % 60}m of work.
            </div>
          </div>
        )}

        {activeSection === 'rules' && (
          <div className="space-y-3">
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {config.customRules.map((rule, i) => (
                <div key={i} className="flex items-start gap-2 p-2 bg-slate-50 rounded-lg">
                  <span className="flex-1 text-sm text-slate-700">{rule}</span>
                  {canEdit && (
                    <button onClick={() => removeRule(i)} className="text-slate-400 hover:text-red-500 flex-shrink-0">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {canEdit && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newRule}
                  onChange={e => setNewRule(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addRule()}
                  placeholder="Add new policy rule..."
                  className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white"
                />
                <button onClick={addRule} className="px-3 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700">
                  <Plus size={16} />
                </button>
              </div>
            )}
          </div>
        )}

        {activeSection === 'holidays' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-slate-700">{(config.holidays || []).length} holidays configured</span>
              {canEdit && (
                <button
                  onClick={() => setShowHolidayForm(true)}
                  className="flex items-center gap-1 text-xs bg-blue-50 text-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-100"
                >
                  <Plus size={14} /> Add Holiday
                </button>
              )}
            </div>

            {showHolidayForm && canEdit && (
              <div className="bg-slate-50 rounded-xl p-4 space-y-3 mb-3">
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" value={newHoliday.name} onChange={e => setNewHoliday(h => ({ ...h, name: e.target.value }))}
                    placeholder="Holiday name..." className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white" />
                  <select value={newHoliday.type} onChange={e => setNewHoliday(h => ({ ...h, type: e.target.value as Holiday['type'] }))}
                    className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white">
                    <option value="NATIONAL">National</option>
                    <option value="RELIGIOUS">Religious</option>
                    <option value="INTERNATIONAL">International</option>
                    <option value="INTERNAL">Internal</option>
                  </select>
                  <input type="date" value={newHoliday.date} onChange={e => setNewHoliday(h => ({ ...h, date: e.target.value }))}
                    className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white" />
                  <input type="date" value={newHoliday.endDate} onChange={e => setNewHoliday(h => ({ ...h, endDate: e.target.value }))}
                    placeholder="End date (optional)" className="border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white" />
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setShowHolidayForm(false)} className="flex-1 py-1.5 border border-slate-200 rounded-lg text-sm">Cancel</button>
                  <button onClick={addHoliday} className="flex-1 py-1.5 bg-blue-600 text-white rounded-lg text-sm">Add</button>
                </div>
              </div>
            )}

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {(config.holidays || []).map(h => (
                <div key={h.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <div>
                    <div className="text-sm font-medium text-slate-800">
                      {h.name}
                      {h.isEstimated && <span className="ml-1 text-xs text-amber-600">(Estimated)</span>}
                    </div>
                    <div className="text-xs text-slate-400">
                      {h.date}{h.endDate ? ` – ${h.endDate}` : ''} · {h.type}
                    </div>
                  </div>
                  {canEdit && (
                    <button onClick={() => removeHoliday(h.id)} className="text-slate-400 hover:text-red-500">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
