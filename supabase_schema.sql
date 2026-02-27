-- ================================================================
-- LOFISTACK OS - SUPABASE SCHEMA
-- Version: 1.0.0
-- Database: PostgreSQL (Supabase)
-- ================================================================

-- ========================
-- ENABLE EXTENSIONS
-- ========================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ========================
-- DROP EXISTING TABLES (Clean Install)
-- ========================
DROP TABLE IF EXISTS "Notifications" CASCADE;
DROP TABLE IF EXISTS "Announcements" CASCADE;
DROP TABLE IF EXISTS "Attendance" CASCADE;
DROP TABLE IF EXISTS "LeaveRequests" CASCADE;
DROP TABLE IF EXISTS "ProfileRequests" CASCADE;
DROP TABLE IF EXISTS "Transactions" CASCADE;
DROP TABLE IF EXISTS "Payroll" CASCADE;
DROP TABLE IF EXISTS "Clients" CASCADE;
DROP TABLE IF EXISTS "SystemSettings" CASCADE;
DROP TABLE IF EXISTS "Employees" CASCADE;

-- ========================
-- EMPLOYEES TABLE
-- ========================
CREATE TABLE "Employees" (
  "id"                  TEXT PRIMARY KEY,
  "name"                TEXT NOT NULL,
  "email"               TEXT UNIQUE NOT NULL,
  "password"            TEXT NOT NULL,
  "role"                TEXT NOT NULL DEFAULT 'EMPLOYEE',
  "employeeNumber"      TEXT NOT NULL,
  "designation"         TEXT NOT NULL DEFAULT '',
  "department"          TEXT NOT NULL DEFAULT '',
  "membershipRoles"     JSONB DEFAULT '[]'::jsonb,
  "phone"               TEXT,
  "nid"                 TEXT,
  "personalEmail"       TEXT,
  "bloodGroup"          TEXT,
  "salary"              NUMERIC(12,2) DEFAULT 0,
  "joiningDate"         TEXT NOT NULL DEFAULT '',
  "address"             TEXT,
  "location"            TEXT,
  "avatar"              TEXT,
  "points"              INTEGER DEFAULT 0,
  "leaveBalance"        NUMERIC(5,1) DEFAULT 10,
  "sickLeaveBalance"    NUMERIC(5,1) DEFAULT 14,
  "casualLeaveBalance"  NUMERIC(5,1) DEFAULT 5,
  "status"              TEXT DEFAULT 'ACTIVE',
  "payrollAdjustments"  JSONB DEFAULT '[]'::jsonb,
  "performanceHistory"  JSONB DEFAULT '[]'::jsonb,
  "passwordHistory"     JSONB DEFAULT '[]'::jsonb,
  "offboardingDetails"  JSONB,
  "createdAt"           TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt"           TIMESTAMPTZ DEFAULT NOW()
);

-- ========================
-- ATTENDANCE TABLE
-- ========================
CREATE TABLE "Attendance" (
  "id"                    TEXT PRIMARY KEY,
  "employeeId"            TEXT NOT NULL REFERENCES "Employees"("id") ON DELETE CASCADE,
  "date"                  TEXT NOT NULL,
  "checkInTime"           TIMESTAMPTZ,
  "checkOutTime"          TIMESTAMPTZ,
  "status"                TEXT NOT NULL DEFAULT 'ABSENT',
  "lateSeverity"          TEXT DEFAULT 'NONE',
  "latePenalty"           NUMERIC(5,4) DEFAULT 0,
  "lateMinutes"           INTEGER DEFAULT 0,
  "points"                INTEGER DEFAULT 0,
  "totalWorkMinutes"      INTEGER DEFAULT 0,
  "totalBreakMinutes"     INTEGER DEFAULT 0,
  "breakHistory"          JSONB DEFAULT '[]'::jsonb,
  "notes"                 TEXT,
  "isWeekend"             BOOLEAN DEFAULT FALSE,
  "isHoliday"             BOOLEAN DEFAULT FALSE,
  "isOvertime"            BOOLEAN DEFAULT FALSE,
  "overtimeApprovals"     JSONB,
  "overtimeStatus"        TEXT,
  "overtimeMinutes"       INTEGER DEFAULT 0,
  "flaggedForReview"      BOOLEAN DEFAULT FALSE,
  "adjustmentRequested"   BOOLEAN DEFAULT FALSE,
  "appealReason"          TEXT,
  "proposedCheckOutTime"  TEXT,
  "earlyReason"           TEXT,
  "weekendReason"         TEXT,
  "appeal"                JSONB,
  "auditTrail"            JSONB DEFAULT '[]'::jsonb,
  "createdAt"             TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt"             TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE ("employeeId", "date")
);

-- ========================
-- LEAVE REQUESTS TABLE
-- ========================
CREATE TABLE "LeaveRequests" (
  "id"            TEXT PRIMARY KEY,
  "employeeId"    TEXT NOT NULL REFERENCES "Employees"("id") ON DELETE CASCADE,
  "employeeName"  TEXT NOT NULL,
  "leaveType"     TEXT NOT NULL,
  "urgency"       TEXT DEFAULT 'NORMAL',
  "dateRanges"    JSONB NOT NULL DEFAULT '[]'::jsonb,
  "totalDays"     NUMERIC(5,1) DEFAULT 1,
  "reason"        TEXT NOT NULL,
  "urgencyNote"   TEXT,
  "attachmentUrl" TEXT,
  "status"        TEXT DEFAULT 'PENDING',
  "submittedAt"   TIMESTAMPTZ DEFAULT NOW(),
  "reviewedBy"    TEXT,
  "reviewedAt"    TIMESTAMPTZ,
  "reviewNotes"   TEXT
);

-- ========================
-- NOTIFICATIONS TABLE
-- ========================
CREATE TABLE "Notifications" (
  "id"            TEXT PRIMARY KEY,
  "title"         TEXT NOT NULL,
  "message"       TEXT NOT NULL,
  "type"          TEXT DEFAULT 'INFO',
  "recipientId"   TEXT,
  "recipientRole" TEXT,
  "senderId"      TEXT,
  "senderName"    TEXT,
  "isRead"        BOOLEAN DEFAULT FALSE,
  "createdAt"     TIMESTAMPTZ DEFAULT NOW(),
  "requiresAction" BOOLEAN DEFAULT FALSE,
  "actionLabel"   TEXT,
  "actionTarget"  TEXT,
  "isGlobal"      BOOLEAN DEFAULT FALSE
);

-- ========================
-- ANNOUNCEMENTS TABLE
-- ========================
CREATE TABLE "Announcements" (
  "id"             TEXT PRIMARY KEY,
  "title"          TEXT NOT NULL,
  "content"        TEXT NOT NULL,
  "postedBy"       TEXT NOT NULL,
  "postedAt"       TIMESTAMPTZ DEFAULT NOW(),
  "expirationDate" TEXT,
  "isPinned"       BOOLEAN DEFAULT FALSE,
  "audience"       TEXT DEFAULT 'ALL'
);

-- ========================
-- CLIENTS TABLE
-- ========================
CREATE TABLE "Clients" (
  "id"             TEXT PRIMARY KEY,
  "name"           TEXT NOT NULL,
  "monthlyRetainer" NUMERIC(12,2) DEFAULT 0,
  "currency"       TEXT DEFAULT 'USD',
  "status"         TEXT DEFAULT 'ACTIVE',
  "billingCycle"   TEXT,
  "contactEmail"   TEXT,
  "country"        TEXT,
  "notes"          TEXT,
  "createdAt"      TIMESTAMPTZ DEFAULT NOW()
);

-- ========================
-- TRANSACTIONS TABLE
-- ========================
CREATE TABLE "Transactions" (
  "id"          TEXT PRIMARY KEY,
  "date"        TEXT NOT NULL,
  "entity"      TEXT,
  "description" TEXT NOT NULL,
  "category"    TEXT,
  "type"        TEXT NOT NULL DEFAULT 'INFLOW',
  "amount"      NUMERIC(12,2) NOT NULL,
  "currency"    TEXT DEFAULT 'BDT',
  "fundSource"  TEXT,
  "clientId"    TEXT REFERENCES "Clients"("id"),
  "employeeId"  TEXT REFERENCES "Employees"("id"),
  "addedBy"     TEXT,
  "balance"     NUMERIC(12,2),
  "notes"       TEXT,
  "createdAt"   TIMESTAMPTZ DEFAULT NOW()
);

-- ========================
-- PAYROLL TABLE
-- ========================
CREATE TABLE "Payroll" (
  "id"               TEXT PRIMARY KEY,
  "employeeId"       TEXT NOT NULL REFERENCES "Employees"("id") ON DELETE CASCADE,
  "employeeName"     TEXT NOT NULL,
  "month"            TEXT NOT NULL,
  "baseSalary"       NUMERIC(12,2) DEFAULT 0,
  "deductions"       NUMERIC(12,2) DEFAULT 0,
  "bonuses"          NUMERIC(12,2) DEFAULT 0,
  "commissions"      NUMERIC(12,2) DEFAULT 0,
  "previousDue"      NUMERIC(12,2) DEFAULT 0,
  "manualAdjustment" NUMERIC(12,2) DEFAULT 0,
  "finalPayout"      NUMERIC(12,2) DEFAULT 0,
  "currency"         TEXT DEFAULT 'BDT',
  "status"           TEXT DEFAULT 'PENDING',
  "paymentDate"      TEXT,
  "paymentMethod"    TEXT,
  "notes"            TEXT,
  "createdAt"        TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE ("employeeId", "month")
);

-- ========================
-- PROFILE REQUESTS TABLE
-- ========================
CREATE TABLE "ProfileRequests" (
  "id"             TEXT PRIMARY KEY,
  "employeeId"     TEXT NOT NULL REFERENCES "Employees"("id") ON DELETE CASCADE,
  "employeeName"   TEXT NOT NULL,
  "field"          TEXT NOT NULL,
  "currentValue"   TEXT,
  "requestedValue" TEXT NOT NULL,
  "reason"         TEXT NOT NULL,
  "status"         TEXT DEFAULT 'PENDING',
  "submittedAt"    TIMESTAMPTZ DEFAULT NOW(),
  "reviewedBy"     TEXT,
  "reviewedAt"     TIMESTAMPTZ
);

-- ========================
-- SYSTEM SETTINGS TABLE
-- ========================
CREATE TABLE "SystemSettings" (
  "id"           TEXT PRIMARY KEY,
  "policyConfig" JSONB,
  "updatedAt"    TIMESTAMPTZ DEFAULT NOW(),
  "updatedBy"    TEXT
);

-- ========================
-- ROW LEVEL SECURITY
-- ========================
ALTER TABLE "Employees" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Attendance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LeaveRequests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Announcements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Clients" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Transactions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Payroll" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProfileRequests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SystemSettings" ENABLE ROW LEVEL SECURITY;

-- Allow all operations via anon key (app handles auth internally)
CREATE POLICY "Allow anon all on Employees" ON "Employees" FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow anon all on Attendance" ON "Attendance" FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow anon all on LeaveRequests" ON "LeaveRequests" FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow anon all on Notifications" ON "Notifications" FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow anon all on Announcements" ON "Announcements" FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow anon all on Clients" ON "Clients" FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow anon all on Transactions" ON "Transactions" FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow anon all on Payroll" ON "Payroll" FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow anon all on ProfileRequests" ON "ProfileRequests" FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow anon all on SystemSettings" ON "SystemSettings" FOR ALL TO anon USING (true) WITH CHECK (true);

-- ========================
-- INDEXES
-- ========================
CREATE INDEX idx_attendance_employee_date ON "Attendance" ("employeeId", "date");
CREATE INDEX idx_attendance_date ON "Attendance" ("date");
CREATE INDEX idx_leave_employee ON "LeaveRequests" ("employeeId");
CREATE INDEX idx_leave_status ON "LeaveRequests" ("status");
CREATE INDEX idx_notifications_recipient ON "Notifications" ("recipientId");
CREATE INDEX idx_notifications_role ON "Notifications" ("recipientRole");
CREATE INDEX idx_transactions_date ON "Transactions" ("date");

-- ========================
-- REALTIME PUBLICATION
-- ========================
BEGIN;
  DROP PUBLICATION IF EXISTS supabase_realtime;
  CREATE PUBLICATION supabase_realtime FOR TABLE
    "Attendance",
    "LeaveRequests",
    "Notifications",
    "Announcements",
    "Employees";
COMMIT;

-- ========================
-- SEED DATA: EMPLOYEES
-- ========================
INSERT INTO "Employees" ("id", "name", "email", "password", "role", "employeeNumber", "designation", "department", "membershipRoles", "salary", "joiningDate", "points", "leaveBalance", "sickLeaveBalance", "casualLeaveBalance", "status") VALUES

-- System Accounts
('EMP_NAYAN', 'Nayan Ahmed', 'nayan@lofistack.com', 'Nayan+lofi@1234', 'ADMIN', 'LS001', 'Chief Executive Officer', 'Executive', '["CEO","Admin","Finance"]', 0, '2022-04-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_SAZZAD', 'Sazzad Hossain', 'sazzad@lofistack.com', 'Sazzad+lofi@1234', 'ADMIN', 'LS002', 'Chief Operating Officer', 'Executive', '["COO","Admin","Finance"]', 0, '2022-04-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_PATOWARY', 'Patowary', 'patowary@lofistack.com', 'Patowary+lofi@1234', 'ADMIN', 'LS003', 'Director', 'Executive', '["Admin","Finance"]', 0, '2022-04-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_ROWNOK', 'Rownok', 'rownok@lofistack.com', 'Rownok+lofi@1234', 'HR', 'LS004', 'HR Manager', 'Human Resources', '["HR","Admin"]', 0, '2022-04-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_H9', 'H9', 'h9@lofistack.com', 'H9+lofi@1234', 'ADMIN', 'LS005', 'Director', 'Executive', '["Admin","Finance","CEO"]', 0, '2022-04-01', 0, 10, 14, 5, 'ACTIVE'),

-- PM Team
('EMP_ASHIK', 'Ashik Ahmed', 'ashik@lofistack.com', 'Ashik+lofi@1234', 'PM', 'LS010', 'Project Manager', 'Product', '["PM-L4"]', 30000, '2022-06-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_JUNAED', 'Junaed Islam', 'junaed@lofistack.com', 'Junaed+lofi@1234', 'PM', 'LS011', 'Project Manager', 'Product', '["PM-L3"]', 28000, '2022-07-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_SAKIB', 'Sakib Hassan', 'sakib@lofistack.com', 'Sakib+lofi@1234', 'PM', 'LS012', 'Project Manager', 'Product', '["PM-L2"]', 25000, '2022-08-01', 0, 10, 14, 5, 'ACTIVE'),

-- Team Leads
('EMP_IMRAN', 'Imran Hossain', 'imran@lofistack.com', 'Imran+lofi@1234', 'TEAM_LEAD', 'LS020', 'Service Team Lead', 'Service', '["Service-Team Lead"]', 22000, '2022-09-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_RAKIB', 'Rakib Ahmed', 'rakib@lofistack.com', 'Rakib+lofi@1234', 'TEAM_LEAD', 'LS021', 'Creative Team Lead', 'Creative', '["Creative-Team Lead"]', 22000, '2022-10-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_RIFAT', 'Rifat Rahman', 'rifat@lofistack.com', 'Rifat+lofi@1234', 'TEAM_LEAD', 'LS022', 'Dev Team Lead', 'Development', '["Dev-Team Lead"]', 25000, '2022-11-01', 0, 10, 14, 5, 'ACTIVE'),

-- Employees
('EMP_ALVEE', 'Alvee Ahmed', 'alvee@lofistack.com', 'Alvee+lofi@1234', 'EMPLOYEE', 'LS030', 'Service Specialist', 'Service', '["Service-L4"]', 18000, '2022-12-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_MAHFUZ', 'Mahfuz Ahmed Chowdhury', 'mahfuz@lofistack.com', 'Mahfuz+lofi@1234', 'EMPLOYEE', 'LS031', 'Service Specialist', 'Service', '["Service-L3"]', 16000, '2023-01-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_EMON', 'Emon Islam', 'emon@lofistack.com', 'Emon+lofi@1234', 'EMPLOYEE', 'LS032', 'Creative Designer', 'Creative', '["Creative-L3"]', 17000, '2023-02-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_ROBIN', 'Robin Khan', 'robin@lofistack.com', 'Robin+lofi@1234', 'EMPLOYEE', 'LS033', 'Developer', 'Development', '["Developer-L2"]', 20000, '2023-03-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_SABBIR', 'Sabbir Ahmed', 'sabbir@lofistack.com', 'Sabbir+lofi@1234', 'EMPLOYEE', 'LS034', 'Service Specialist', 'Service', '["Service-L3"]', 15000, '2023-04-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_TAWHID', 'Tawhid Islam', 'tawhid@lofistack.com', 'Tawhid+lofi@1234', 'EMPLOYEE', 'LS035', 'Creative Designer', 'Creative', '["Creative-L2"]', 14000, '2023-05-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_NADIA', 'Nadia Rahman', 'nadia@lofistack.com', 'Nadia+lofi@1234', 'EMPLOYEE', 'LS036', 'Operations Specialist', 'Operations', '["Operations-L3"]', 16000, '2023-06-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_ARIF', 'Arif Hossain', 'arif@lofistack.com', 'Arif+lofi@1234', 'EMPLOYEE', 'LS037', 'Client Acquisition', 'Sales', '["Client Acquisition-L2"]', 15000, '2023-07-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_SUMAIYA', 'Sumaiya Akter', 'sumaiya@lofistack.com', 'Sumaiya+lofi@1234', 'EMPLOYEE', 'LS038', 'Service Specialist', 'Service', '["Service-L2"]', 13000, '2023-08-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_JAHID', 'Jahid Hassan', 'jahid@lofistack.com', 'Jahid+lofi@1234', 'EMPLOYEE', 'LS039', 'Developer', 'Development', '["Developer-L1"]', 14000, '2023-09-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_TAMIM', 'Tamim Ahmed', 'tamim@lofistack.com', 'Tamim+lofi@1234', 'EMPLOYEE', 'LS040', 'Creative Designer', 'Creative', '["Creative-L1"]', 12000, '2023-10-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_SADIA', 'Sadia Islam', 'sadia@lofistack.com', 'Sadia+lofi@1234', 'EMPLOYEE', 'LS041', 'Operations Specialist', 'Operations', '["Operations-L2"]', 13000, '2023-11-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_MURAD', 'Murad Ali', 'murad@lofistack.com', 'Murad+lofi@1234', 'EMPLOYEE', 'LS042', 'Service Specialist', 'Service', '["Service-L2"]', 13000, '2023-12-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_FARIA', 'Faria Akter', 'faria@lofistack.com', 'Faria+lofi@1234', 'EMPLOYEE', 'LS043', 'Client Acquisition', 'Sales', '["Client Acquisition-L1"]', 12000, '2024-01-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_NAHID', 'Nahid Islam', 'nahid@lofistack.com', 'Nahid+lofi@1234', 'EMPLOYEE', 'LS044', 'Service Specialist', 'Service', '["Service-L1"]', 11000, '2024-02-01', 0, 10, 14, 5, 'ACTIVE'),
('EMP_MITU', 'Mitu Rahman', 'mitu@lofistack.com', 'Mitu+lofi@1234', 'EMPLOYEE', 'LS045', 'Creative Designer', 'Creative', '["Creative-L1"]', 11000, '2024-03-01', 0, 10, 14, 5, 'ACTIVE'),

-- Interns
('EMP_INTERN1', 'Tanvir Ahmed', 'tanvir@lofistack.com', 'Tanvir+lofi@1234', 'INTERN', 'LS050', 'Intern Developer', 'Development', '["Developer-L1"]', 8000, '2024-06-01', 0, 5, 7, 3, 'ACTIVE'),
('EMP_INTERN2', 'Tasnim Islam', 'tasnim@lofistack.com', 'Tasnim+lofi@1234', 'INTERN', 'LS051', 'Intern Designer', 'Creative', '["Creative-L1"]', 7000, '2024-07-01', 0, 5, 7, 3, 'ACTIVE'),
('EMP_INTERN3', 'Shanto Roy', 'shanto@lofistack.com', 'Shanto+lofi@1234', 'INTERN', 'LS052', 'Intern Ops', 'Operations', '["Operations-L2"]', 7000, '2024-08-01', 0, 5, 7, 3, 'ACTIVE');

-- ========================
-- SEED DATA: SYSTEM SETTINGS (Policy)
-- ========================
INSERT INTO "SystemSettings" ("id", "policyConfig", "updatedAt") VALUES (
  'POLICY',
  '{
    "shiftStartHour": 19,
    "shiftStartMinute": 0,
    "lateGraceMinutes": 30,
    "workingDaysPerMonth": 26,
    "paidLeavePerYear": 10,
    "sickLeavePerYear": 14,
    "casualLeavePerYear": 5,
    "urgentLeaveLeadDays": 5,
    "maxBreakMinutes": 90,
    "overtimeThresholdMinutes": 600,
    "pointsOnTime": 5,
    "pointsLate25": -2,
    "pointsLate50": -5,
    "pointsLate75": -8,
    "pointsUnpaid": -15,
    "pointsAbsent": -20,
    "pointsLeaveApproved": 0,
    "pointsBreakExceeded": -3,
    "pointsOvertime": 10,
    "customRules": [
      "All employees must check in by 7:30 PM sharp",
      "07:31 PM or later will be marked as LATE",
      "No grace period will be provided under any circumstances",
      "Late deductions CANNOT be offset by leave of any kind",
      "Break: 1 hour dinner (fixed) + 30 min extra per day (total max 1.5 hours)",
      "Exceeding break limit deducts 3 points and sends alert to HR & Admin",
      "Employees must ensure power backup and internet backup - no excuses accepted",
      "Internet/power failure deducts points; employee can show proof to HR",
      "Unused Paid Leave at year-end = (Monthly Basic Salary / Working Days) x Remaining Days",
      "Monthly Basic Salary = 60% of Gross; House Rent = 20%; Medical = 10%; Other = 10%",
      "Checking in before 6:45 PM requires an early check-in reason",
      "Working past 5:00 AM without checkout triggers missed checkout alert",
      "Overtime starts after 10 hours; requires HR + Admin dual approval"
    ],
    "holidays": [
      {"id": "H001", "name": "New Year Eve", "date": "2026-01-31", "type": "INTERNATIONAL"},
      {"id": "H002", "name": "Eid-ul-Fitr (Eve)", "date": "2026-03-17", "type": "RELIGIOUS", "isEstimated": true},
      {"id": "H003", "name": "Eid-ul-Fitr", "date": "2026-03-18", "type": "RELIGIOUS", "isEstimated": true},
      {"id": "H004", "name": "Eid-ul-Fitr (Day After)", "date": "2026-03-19", "type": "RELIGIOUS", "isEstimated": true},
      {"id": "H005", "name": "Independence Day of Bangladesh", "date": "2026-03-26", "type": "NATIONAL"},
      {"id": "H006", "name": "Shab-e-Qadr", "date": "2026-03-27", "type": "RELIGIOUS", "isEstimated": true},
      {"id": "H007", "name": "Pohela Boishakh (Bengali New Year)", "date": "2026-04-14", "type": "NATIONAL"},
      {"id": "H008", "name": "Eid-ul-Adha (Eve)", "date": "2026-05-26", "type": "RELIGIOUS", "isEstimated": true},
      {"id": "H009", "name": "Eid-ul-Adha", "date": "2026-05-27", "type": "RELIGIOUS", "isEstimated": true},
      {"id": "H010", "name": "Eid-ul-Adha (Day After)", "date": "2026-05-28", "type": "RELIGIOUS", "isEstimated": true},
      {"id": "H011", "name": "Monsa Puja", "date": "2026-08-17", "type": "RELIGIOUS"},
      {"id": "H012", "name": "Religious Holiday", "date": "2026-08-28", "type": "RELIGIOUS", "isEstimated": true},
      {"id": "H013", "name": "USA Labor Day", "date": "2026-09-07", "type": "INTERNATIONAL"},
      {"id": "H014", "name": "Durga Puja (Saptami)", "date": "2026-10-19", "type": "RELIGIOUS"},
      {"id": "H015", "name": "Durga Puja (Ashtami)", "date": "2026-10-20", "type": "RELIGIOUS"},
      {"id": "H016", "name": "Durga Puja (Navami)", "date": "2026-10-21", "type": "RELIGIOUS"},
      {"id": "H017", "name": "Victory Day of Bangladesh", "date": "2026-12-16", "type": "NATIONAL"},
      {"id": "H018", "name": "Christmas Day", "date": "2026-12-25", "type": "INTERNATIONAL"},
      {"id": "H019", "name": "Year-End Holiday", "date": "2026-12-31", "type": "INTERNAL"}
    ]
  }'::jsonb,
  NOW()
);

-- ========================
-- SEED DATA: INITIAL ANNOUNCEMENT
-- ========================
INSERT INTO "Announcements" ("id", "title", "content", "postedBy", "postedAt", "isPinned", "audience") VALUES
(
  'ANN_WELCOME',
  'Welcome to LofiStack OS',
  'Welcome to the LofiStack OS - your HR management system. Please check in by 7:00 PM BST. Late grace period ends at 7:30 PM. For any issues, contact Rownok Bhai (HR).',
  'HR Department',
  NOW(),
  TRUE,
  'ALL'
);

-- ========================
-- SEED DATA: CLIENTS
-- ========================
INSERT INTO "Clients" ("id", "name", "monthlyRetainer", "currency", "status", "country") VALUES
('CLIENT_001', 'US Client Alpha', 2000, 'USD', 'ACTIVE', 'USA'),
('CLIENT_002', 'UK Client Beta', 1500, 'USD', 'ACTIVE', 'UK'),
('CLIENT_003', 'Local Client Gamma', 50000, 'BDT', 'ACTIVE', 'Bangladesh');

-- ========================
-- DONE
-- ========================
-- Schema creation complete.
-- Run this SQL in your Supabase SQL Editor.
-- URL: https://kbiqxfjigdaiyhriqxfu.supabase.co
