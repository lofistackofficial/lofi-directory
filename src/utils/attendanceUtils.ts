import { LateSeverity, DayState, PolicyConfig } from '../types';
import { HOLIDAYS_2026 } from '../constants';

export function getDhakaTime(date?: Date): Date {
  const d = date || new Date();
  // Convert to Dhaka time (UTC+6)
  const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
  return new Date(utc + (6 * 3600000));
}

export function formatDhakaTime(isoString: string): string {
  if (!isoString) return '--:--';
  const date = new Date(isoString);
  const dhaka = getDhakaTime(date);
  return dhaka.toLocaleTimeString('en-BD', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export function getDhakaShiftDate(date?: Date): string {
  const d = getDhakaTime(date);
  // Shift date logic: if before 6 AM, it belongs to the previous day's shift
  if (d.getHours() < 6) {
    d.setDate(d.getDate() - 1);
  }
  return d.toISOString().split('T')[0];
}

export function isDhakaWeekend(date?: Date): boolean {
  const d = getDhakaTime(date);
  const day = d.getDay();
  // Friday (5) and Saturday (6) are weekends in Bangladesh
  return day === 5 || day === 6;
}

export function isHoliday(dateStr: string, holidays: typeof HOLIDAYS_2026): boolean {
  return holidays.some(h => {
    if (h.date === dateStr) return true;
    // Check date range
    return false;
  });
}

export function calculateLateMinutes(checkInTime: string, shiftStartHour: number, shiftStartMinute: number): number {
  const checkIn = new Date(checkInTime);
  const dhaka = getDhakaTime(checkIn);

  const shiftStartMinutes = shiftStartHour * 60 + shiftStartMinute;
  const checkInMinutes = dhaka.getHours() * 60 + dhaka.getMinutes();

  // Handle check-in after midnight (late night / next day)
  let adjustedMinutes = checkInMinutes;
  if (dhaka.getHours() < 12) {
    // After midnight, add 24 hours worth of minutes
    adjustedMinutes = checkInMinutes + 24 * 60;
  }

  const lateMinutes = adjustedMinutes - shiftStartMinutes;
  return Math.max(0, lateMinutes);
}

export function getLateSeverity(lateMinutes: number, graceMinutes: number): LateSeverity {
  if (lateMinutes <= graceMinutes) return 'NONE';
  const actualLate = lateMinutes - graceMinutes;
  if (actualLate <= 30) return 'LATE_25';
  if (actualLate <= 60) return 'LATE_50';
  if (actualLate <= 90) return 'LATE_75';
  return 'UNPAID';
}

export function getPenaltyMultiplier(severity: LateSeverity): number {
  switch (severity) {
    case 'LATE_25': return 0.25;
    case 'LATE_50': return 0.50;
    case 'LATE_75': return 0.75;
    case 'UNPAID': return 1.00;
    default: return 0;
  }
}

export function calculateDailyRate(grossSalary: number, workingDays: number): number {
  const basicSalary = grossSalary * 0.60;
  return basicSalary / workingDays;
}

export function calculatePenaltyAmount(grossSalary: number, severity: LateSeverity, workingDays: number): number {
  const dailyRate = calculateDailyRate(grossSalary, workingDays);
  const multiplier = getPenaltyMultiplier(severity);
  return dailyRate * multiplier;
}

export function countWorkingDays(startDate: string, endDate: string, holidays: typeof HOLIDAYS_2026): number {
  const start = new Date(startDate);
  const end = new Date(endDate);
  let count = 0;

  const current = new Date(start);
  while (current <= end) {
    const dateStr = current.toISOString().split('T')[0];
    const day = current.getDay();
    const isWeekend = day === 5 || day === 6;
    const isHol = isHoliday(dateStr, holidays);
    if (!isWeekend && !isHol) count++;
    current.setDate(current.getDate() + 1);
  }

  return count;
}

export function calculateLeaveEncashment(grossSalary: number, remainingDays: number, workingDaysPerMonth: number): number {
  const basicSalary = grossSalary * 0.60;
  const perDayRate = basicSalary / workingDaysPerMonth;
  return perDayRate * remainingDays;
}

export function calculateTotalWorkMinutes(checkInTime?: string, checkOutTime?: string): number {
  if (!checkInTime || !checkOutTime) return 0;
  const start = new Date(checkInTime).getTime();
  const end = new Date(checkOutTime).getTime();
  return Math.max(0, Math.floor((end - start) / 60000));
}

export function isOvertimeDay(totalWorkMinutes: number, breakMinutes: number, thresholdMinutes: number): boolean {
  const netWorkMinutes = totalWorkMinutes - breakMinutes;
  return netWorkMinutes >= thresholdMinutes;
}

export function getSeverityLabel(severity: LateSeverity): string {
  switch (severity) {
    case 'LATE_25': return 'Late (25% Penalty)';
    case 'LATE_50': return 'Late (50% Penalty)';
    case 'LATE_75': return 'Late (75% Penalty)';
    case 'UNPAID': return 'Severe Late (Unpaid)';
    default: return 'On Time';
  }
}

export function getDayStateLabel(state: DayState): string {
  switch (state) {
    case 'PRESENT': return 'Present';
    case 'LATE': return 'Late';
    case 'ABSENT': return 'Absent';
    case 'LEAVE': return 'On Leave';
    case 'HOLIDAY': return 'Holiday';
    case 'WEEKEND': return 'Weekend';
    case 'WEEKEND_PENDING': return 'Weekend (Pending)';
    case 'HALF_DAY': return 'Half Day';
    default: return state;
  }
}
