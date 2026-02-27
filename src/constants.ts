// System account emails that don't participate in HR features
export const SYSTEM_ACCOUNTS = [
  'admin@lofistack.com',
  'hr@lofistack.com',
];

// Placeholder user names (not real employees)
export const PLACEHOLDER_EMPLOYEES = [
  'Super Admin',
  'Senior Dev',
  'Marketing Lead',
  'HR Department',
  'Intern Dev',
  'Project Manager',
  'Tech Lead',
];

// Owners who are exempt from attendance deductions
export const OWNER_EMAILS = [
  'nayan@lofistack.com',
  'sazzad@lofistack.com',
  'patowary@lofistack.com',
];

// Emails with Finance access
export const FINANCE_ACCESS_EMAILS = [
  'admin@lofistack.com',
  'nayan@lofistack.com',
  'sazzad@lofistack.com',
  'patowary@lofistack.com',
  'h9@lofistack.com',
];

// Directors (senior leadership)
export const DIRECTOR_EMAILS = [
  'nayan@lofistack.com',
  'sazzad@lofistack.com',
  'patowary@lofistack.com',
  'h9@lofistack.com',
];

// Admins with elevated HR access
export const ADMIN_EMAILS = [
  'nayan@lofistack.com',
  'patowary@lofistack.com',
  'sazzad@lofistack.com',
  'rownok@lofistack.com',
  'h9@lofistack.com',
  'admin@lofistack.com',
];

// Role that can assign admin role (only super admin)
export const SUPER_ADMIN_EMAIL = 'admin@lofistack.com';

// Controllers who can see sensitive data
export const CONTROLLERS = [
  'admin@lofistack.com',
  'hr@lofistack.com',
  'nayan@lofistack.com',
  'sazzad@lofistack.com',
  'patowary@lofistack.com',
  'h9@lofistack.com',
  'rownok@lofistack.com',
];

// Shift configuration (BST = UTC+6)
export const SHIFT_START_HOUR = 19; // 7 PM
export const SHIFT_START_MINUTE = 0;
export const LATE_GRACE_MINUTES = 30; // 7:31 PM onwards is late
export const EARLY_CHECKIN_HOUR = 18; // 6 PM early check-in
export const EARLY_CHECKIN_WINDOW_END = 18; // 6:45 PM window
export const EARLY_CHECKIN_WINDOW_END_MINUTE = 45;
export const CHECKOUT_LIMIT_HOUR = 5; // 5 AM missed checkout alert

// Late penalty slabs
export const LATE_SLABS = {
  LATE_25: { startMin: 31, endMin: 60, penalty: 0.25 },    // 7:31 - 8:00
  LATE_50: { startMin: 61, endMin: 90, penalty: 0.50 },    // 8:01 - 8:30
  LATE_75: { startMin: 91, endMin: 120, penalty: 0.75 },   // 8:31 - 9:00
  UNPAID:  { startMin: 121, penalty: 1.00 },               // After 9:00
};

// Break limits
export const MAX_BREAK_MINUTES = 90; // 1 hour dinner + 30 min buffer
export const MAX_SINGLE_BREAK = 30; // Max for non-dinner break
export const OVERTIME_THRESHOLD_MINUTES = 600; // 10 hours

// 2026 Bangladesh Holidays
import type { Holiday } from './types';
export const HOLIDAYS_2026: Holiday[] = [
  { id: 'H001', name: 'New Year\'s Eve', date: '2026-01-31', type: 'INTERNATIONAL' as const },
  { id: 'H002', name: 'Eid-ul-Fitr (Eve)', date: '2026-03-17', type: 'RELIGIOUS' as const, isEstimated: true },
  { id: 'H003', name: 'Eid-ul-Fitr', date: '2026-03-18', type: 'RELIGIOUS' as const, isEstimated: true },
  { id: 'H004', name: 'Eid-ul-Fitr (Day After)', date: '2026-03-19', type: 'RELIGIOUS' as const, isEstimated: true },
  { id: 'H005', name: 'Independence Day of Bangladesh', date: '2026-03-26', type: 'NATIONAL' as const },
  { id: 'H006', name: 'Shab-e-Qadr', date: '2026-03-27', type: 'RELIGIOUS' as const, isEstimated: true },
  { id: 'H007', name: 'Pohela Boishakh (Bengali New Year)', date: '2026-04-14', type: 'NATIONAL' as const },
  { id: 'H008', name: 'Eid-ul-Adha (Eve)', date: '2026-05-26', type: 'RELIGIOUS' as const, isEstimated: true },
  { id: 'H009', name: 'Eid-ul-Adha', date: '2026-05-27', type: 'RELIGIOUS' as const, isEstimated: true },
  { id: 'H010', name: 'Eid-ul-Adha (Day After)', date: '2026-05-28', type: 'RELIGIOUS' as const, isEstimated: true },
  { id: 'H011', name: 'Monsa Puja', date: '2026-08-17', type: 'RELIGIOUS' as const },
  { id: 'H012', name: 'Religious Holiday', date: '2026-08-28', type: 'RELIGIOUS' as const, isEstimated: true },
  { id: 'H013', name: 'USA Labor Day', date: '2026-09-07', type: 'INTERNATIONAL' as const },
  { id: 'H014', name: 'Durga Puja (Saptami)', date: '2026-10-19', type: 'RELIGIOUS' as const },
  { id: 'H015', name: 'Durga Puja (Ashtami)', date: '2026-10-20', type: 'RELIGIOUS' as const },
  { id: 'H016', name: 'Durga Puja (Navami)', date: '2026-10-21', type: 'RELIGIOUS' as const },
  { id: 'H017', name: 'Victory Day of Bangladesh', date: '2026-12-16', type: 'NATIONAL' as const },
  { id: 'H018', name: 'Christmas Day', date: '2026-12-25', type: 'INTERNATIONAL' as const },
  { id: 'H019', name: 'Year-End Holiday', date: '2026-12-31', type: 'INTERNAL' as const },
];

// Default Policy Config
export const DEFAULT_POLICY_CONFIG = {
  shiftStartHour: 19,
  shiftStartMinute: 0,
  lateGraceMinutes: 30,
  workingDaysPerMonth: 26,
  paidLeavePerYear: 10,
  sickLeavePerYear: 14,
  casualLeavePerYear: 5,
  urgentLeaveLeadDays: 5,
  maxBreakMinutes: 90,
  overtimeThresholdMinutes: 600,
  pointsOnTime: 5,
  pointsLate25: -2,
  pointsLate50: -5,
  pointsLate75: -8,
  pointsUnpaid: -15,
  pointsAbsent: -20,
  pointsLeaveApproved: 0,
  pointsBreakExceeded: -3,
  pointsOvertime: 10,
  customRules: [
    '• All employees must check in by 7:30 PM sharp',
    '• 07:31 PM or later will be marked as LATE',
    '• No grace period will be provided under any circumstances',
    '• Late deductions CANNOT be offset by leave of any kind',
    '• Break: 1 hour dinner (fixed) + 30 min extra per day (total max 1.5 hours)',
    '• Exceeding break limit deducts 3 points and sends alert to HR & Admin',
    '• Employees must ensure power backup and internet backup — no excuses accepted',
    '• Internet/power failure deducts points; employee can show proof to HR',
    '• Unused Paid Leave at year-end = (Monthly Basic Salary / Working Days) × Remaining Days',
    '• Monthly Basic Salary = 60% of Gross; House Rent = 20%; Medical = 10%; Other = 10%',
    '• Checking in before 6:45 PM requires an early check-in reason',
    '• Working past 5:00 AM without checkout triggers missed checkout alert',
    '• Overtime starts after 10 hours; requires HR + Admin dual approval',
  ],
  holidays: HOLIDAYS_2026,
};
