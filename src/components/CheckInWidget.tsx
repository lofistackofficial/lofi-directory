import React, { useState, useEffect, useRef } from 'react';
import { Clock, LogIn, LogOut, Coffee, Play, AlertTriangle, CheckCircle, Timer } from 'lucide-react';
import { AttendanceRecord, Employee, PolicyConfig } from '../types';
import { getDhakaTime, getDhakaShiftDate, isDhakaWeekend, getLateSeverity, calculateLateMinutes, getSeverityLabel } from '../utils/attendanceUtils';

interface CheckInWidgetProps {
  currentUser: Employee;
  todayRecord?: AttendanceRecord;
  policyConfig: PolicyConfig;
  onCheckIn: (time: Date, earlyReason?: string) => void;
  onCheckOut: (time: Date) => void;
  onStartBreak: () => void;
  onEndBreak: () => void;
  onBreakExceeded: (totalMinutes: number) => void;
  onOvertimeAlert: (totalMinutes: number) => void;
  onMissedCheckout: () => void;
  onWeekendCheckIn: (reason: string) => void;
  onNoTasks: () => void;
}

export function CheckInWidget({
  currentUser,
  todayRecord,
  policyConfig,
  onCheckIn,
  onCheckOut,
  onStartBreak,
  onEndBreak,
  onBreakExceeded,
  onOvertimeAlert,
  onMissedCheckout,
  onWeekendCheckIn,
  onNoTasks,
}: CheckInWidgetProps) {
  const [now, setNow] = useState(getDhakaTime());
  const [earlyReason, setEarlyReason] = useState('');
  const [showEarlyForm, setShowEarlyForm] = useState(false);
  const [weekendReason, setWeekendReason] = useState('');
  const [showWeekendForm, setShowWeekendForm] = useState(false);
  const [noTasksReason, setNoTasksReason] = useState('');
  const [showNoTasksForm, setShowNoTasksForm] = useState(false);
  const breakAlertSent = useRef(false);
  const overtimeAlertSent = useRef(false);
  const missedCheckoutAlertSent = useRef(false);

  useEffect(() => {
    const interval = setInterval(() => {
      const newNow = getDhakaTime();
      setNow(newNow);

      // Check for missed checkout (after 5 AM)
      if (newNow.getHours() === 5 && newNow.getMinutes() === 0 && todayRecord?.checkInTime && !todayRecord?.checkOutTime && !missedCheckoutAlertSent.current) {
        onMissedCheckout();
        missedCheckoutAlertSent.current = true;
      }

      // Check break time
      if (todayRecord?.checkInTime && !todayRecord?.checkOutTime) {
        const currentBreak = getOpenBreak();
        if (currentBreak && currentBreak.start) {
          const breakStart = new Date(currentBreak.start);
          const breakMinutes = Math.floor((newNow.getTime() - getDhakaTime(breakStart).getTime()) / 60000);
          const maxBreak = policyConfig.maxBreakMinutes || 90;
          if (breakMinutes >= maxBreak && !breakAlertSent.current) {
            onBreakExceeded(breakMinutes + (todayRecord.totalBreakMinutes || 0));
            breakAlertSent.current = true;
          }
        }

        // Check overtime
        if (todayRecord?.checkInTime) {
          const workStart = new Date(todayRecord.checkInTime);
          const workMinutes = Math.floor((newNow.getTime() - workStart.getTime()) / 60000) - (todayRecord.totalBreakMinutes || 0);
          if (workMinutes >= (policyConfig.overtimeThresholdMinutes || 600) && !overtimeAlertSent.current) {
            onOvertimeAlert(workMinutes);
            overtimeAlertSent.current = true;
          }
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [todayRecord, policyConfig]);

  function getOpenBreak() {
    if (!todayRecord?.breakHistory) return null;
    return todayRecord.breakHistory.find(b => b.start && !b.end) || null;
  }

  const isWeekend = isDhakaWeekend(now);
  const isCheckedIn = !!todayRecord?.checkInTime;
  const isCheckedOut = !!todayRecord?.checkOutTime;
  const isOnBreak = !!getOpenBreak();
  const isShiftComplete = isCheckedIn && isCheckedOut;

  const hour = now.getHours();
  const minute = now.getMinutes();
  const isEarlyWindow = hour === 18 && minute < 45;
  const isEarlyPreShift = hour < 18 || (hour === 18 && minute < 45);
  const isAfterWindow = hour >= 19;

  // Get current status for late calculation
  let lateStatus = '';
  if (isCheckedIn && todayRecord?.checkInTime) {
    const lateMinutes = calculateLateMinutes(
      todayRecord.checkInTime,
      policyConfig.shiftStartHour,
      policyConfig.shiftStartMinute
    );
    const severity = getLateSeverity(lateMinutes, policyConfig.lateGraceMinutes);
    lateStatus = getSeverityLabel(severity);
  }

  // Clock display
  const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
  const nyTime = new Date(now.getTime() - (6 * 3600000)).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'America/New_York' });
  const dateStr = now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  function handleCheckIn() {
    if (isEarlyPreShift && hour < 18) {
      return; // Too early
    }
    if (isEarlyWindow) {
      setShowEarlyForm(true);
      return;
    }
    if (isWeekend) {
      setShowWeekendForm(true);
      return;
    }
    onCheckIn(new Date());
  }

  function submitEarlyCheckin() {
    if (!earlyReason.trim()) return;
    setShowEarlyForm(false);
    onCheckIn(new Date(), earlyReason);
    setEarlyReason('');
  }

  function submitWeekendCheckin() {
    if (!weekendReason.trim()) return;
    setShowWeekendForm(false);
    onWeekendCheckIn(weekendReason);
    setWeekendReason('');
  }

  function submitNoTasks() {
    if (!noTasksReason.trim()) return;
    setShowNoTasksForm(false);
    onNoTasks();
    setNoTasksReason('');
  }

  // Don't show check-in for admin@lofistack.com or hr@lofistack.com
  if (['admin@lofistack.com', 'hr@lofistack.com'].includes(currentUser.email)) {
    return null;
  }

  const totalBreakMinutes = todayRecord?.totalBreakMinutes || 0;
  const openBreak = getOpenBreak();
  const currentBreakMinutes = openBreak?.start
    ? Math.floor((now.getTime() - getDhakaTime(new Date(openBreak.start)).getTime()) / 60000)
    : 0;
  const maxBreak = policyConfig.maxBreakMinutes || 90;
  const breakRemaining = maxBreak - totalBreakMinutes - currentBreakMinutes;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
      {/* Clock */}
      <div className="text-center mb-6">
        <div className="text-4xl font-bold text-slate-800 font-mono tracking-tight">{timeStr}</div>
        <div className="text-sm text-slate-400 mt-1">{dateStr}</div>
        <div className="text-xs text-slate-400 mt-0.5">🇧🇩 Dhaka Time · 🇺🇸 NY: {nyTime}</div>
        {isWeekend && (
          <div className="mt-2 inline-flex items-center gap-1 bg-amber-100 text-amber-700 text-xs px-3 py-1 rounded-full font-medium">
            <AlertTriangle size={12} /> Weekend Day
          </div>
        )}
      </div>

      {/* Shift Complete */}
      {isShiftComplete ? (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
          <CheckCircle size={24} className="text-green-500 mx-auto mb-2" />
          <div className="font-semibold text-green-700">Shift Complete</div>
          <div className="text-sm text-green-600 mt-1">
            {new Date(todayRecord!.checkInTime!).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}
            {' → '}
            {new Date(todayRecord!.checkOutTime!).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}
          </div>
          {lateStatus && lateStatus !== 'On Time' && (
            <div className="mt-2 text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-1">
              Status: {lateStatus}
            </div>
          )}
          {(todayRecord!.totalBreakMinutes || 0) > 0 && (
            <div className="mt-1 text-xs text-slate-500">
              Break taken: {todayRecord!.totalBreakMinutes} min
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Status display when checked in */}
          {isCheckedIn && (
            <div className="mb-4 p-3 bg-blue-50 rounded-xl">
              <div className="flex justify-between items-center text-sm">
                <div>
                  <span className="text-slate-500">Checked in: </span>
                  <span className="font-medium text-slate-700">
                    {new Date(todayRecord!.checkInTime!).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}
                  </span>
                </div>
                {lateStatus && lateStatus !== 'On Time' && (
                  <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">{lateStatus}</span>
                )}
              </div>
              {/* Break info */}
              {isOnBreak ? (
                <div className="mt-2 text-xs text-orange-600 bg-orange-50 rounded-lg p-2">
                  <Timer size={12} className="inline mr-1" />
                  On break: {currentBreakMinutes} min
                  {breakRemaining <= 10 && (
                    <span className="ml-2 font-bold text-red-600"> — {breakRemaining} min remaining!</span>
                  )}
                </div>
              ) : totalBreakMinutes > 0 && (
                <div className="mt-2 text-xs text-slate-500">
                  <Coffee size={12} className="inline mr-1" />
                  Break used: {totalBreakMinutes} min of {maxBreak} min
                </div>
              )}
            </div>
          )}

          {/* Action buttons */}
          {!isCheckedIn ? (
            <div>
              {hour < 18 ? (
                <div className="text-center py-6 text-slate-400">
                  <Clock size={24} className="mx-auto mb-2 text-slate-300" />
                  <div className="text-sm">Check-in opens at 6:00 PM</div>
                  <div className="text-xs mt-1 text-slate-300">Check-in Deadline: 7:30 PM Sharp (No Grace Period)</div>
                </div>
              ) : (
                <button
                  onClick={handleCheckIn}
                  className="w-full py-4 bg-green-500 hover:bg-green-600 text-white rounded-xl font-semibold text-lg flex items-center justify-center gap-3 transition-colors shadow-sm"
                >
                  <LogIn size={20} /> Check In
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {/* Break button */}
              {isOnBreak ? (
                <button
                  onClick={onEndBreak}
                  className="w-full py-3 bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <Play size={18} /> Resume Work
                </button>
              ) : (
                <button
                  onClick={onStartBreak}
                  disabled={breakRemaining <= 0}
                  className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  <Coffee size={18} />
                  {breakRemaining <= 0 ? 'Break Limit Reached' : 'Take Break'}
                </button>
              )}

              {/* Checkout */}
              {!isOnBreak && (
                <button
                  onClick={() => onCheckOut(new Date())}
                  className="w-full py-3 bg-red-500 hover:bg-red-600 text-white rounded-xl font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <LogOut size={18} /> Check Out
                </button>
              )}

              {/* No Tasks button */}
              <button
                onClick={() => setShowNoTasksForm(true)}
                className="w-full py-2 border border-slate-200 text-slate-500 hover:bg-slate-50 rounded-lg text-sm font-medium transition-colors"
              >
                No Tasks Available
              </button>
            </div>
          )}
        </>
      )}

      {/* Early Check-in Form */}
      {showEarlyForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm">
            <h3 className="font-semibold text-slate-800 mb-2">Early Check-In</h3>
            <p className="text-sm text-slate-500 mb-4">You're checking in before 6:45 PM. Please provide a reason for accountability.</p>
            <textarea
              value={earlyReason}
              onChange={e => setEarlyReason(e.target.value)}
              placeholder="Why are you checking in early?"
              rows={3}
              className="w-full border border-slate-200 rounded-lg p-3 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 mb-3"
            />
            <div className="flex gap-2">
              <button onClick={() => setShowEarlyForm(false)} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm text-slate-600">Cancel</button>
              <button onClick={submitEarlyCheckin} disabled={!earlyReason.trim()} className="flex-1 py-2 bg-green-500 text-white rounded-lg text-sm font-medium disabled:opacity-50">Check In</button>
            </div>
          </div>
        </div>
      )}

      {/* Weekend Form */}
      {showWeekendForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm">
            <h3 className="font-semibold text-slate-800 mb-2">Weekend Work</h3>
            <p className="text-sm text-slate-500 mb-4">This is a weekend. HR & Admin will be notified. Please provide a reason.</p>
            <textarea
              value={weekendReason}
              onChange={e => setWeekendReason(e.target.value)}
              placeholder="Why are you working on the weekend?"
              rows={3}
              className="w-full border border-slate-200 rounded-lg p-3 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 mb-3"
            />
            <div className="flex gap-2">
              <button onClick={() => setShowWeekendForm(false)} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm text-slate-600">Cancel</button>
              <button onClick={submitWeekendCheckin} disabled={!weekendReason.trim()} className="flex-1 py-2 bg-amber-500 text-white rounded-lg text-sm font-medium disabled:opacity-50">Submit & Check In</button>
            </div>
          </div>
        </div>
      )}

      {/* No Tasks Form */}
      {showNoTasksForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm">
            <h3 className="font-semibold text-slate-800 mb-2">No Tasks Available</h3>
            <p className="text-sm text-slate-500 mb-4">HR and PM will be notified that you have no tasks assigned.</p>
            <textarea
              value={noTasksReason}
              onChange={e => setNoTasksReason(e.target.value)}
              placeholder="Additional context (optional)"
              rows={3}
              className="w-full border border-slate-200 rounded-lg p-3 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 mb-3"
            />
            <div className="flex gap-2">
              <button onClick={() => setShowNoTasksForm(false)} className="flex-1 py-2 border border-slate-200 rounded-lg text-sm text-slate-600">Cancel</button>
              <button onClick={submitNoTasks} className="flex-1 py-2 bg-blue-500 text-white rounded-lg text-sm font-medium">Notify PM & HR</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
