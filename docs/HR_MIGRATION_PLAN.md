# HR Migration Plan — `pms_updated` → `pms_revamp`

---

## 1. Dual-Database Architecture

| Connection | Database | Access | Purpose |
|---|---|---|---|
| `mysql` (default) | `pms_revamp` | Read / Write | New Laravel 13 modular monolith database |
| `legacy` | `pms_updated` | **Read-Only** | Local restored backup used strictly for inspection & idempotent ETL |

**Hard Safety Rules:**
- Zero writes, updates, deletes, or migrations ever executed against `legacy` (`pms_updated`).
- Never connect `pms_revamp` to production hosts.
- Credentials stored exclusively in local `.env` (never committed or documented).

---

## 2. Target Modular Structure (`app/Modules/`)

```text
app/Modules/
├── Core/
│   ├── Models/ (User.php)
│   └── Console/Commands/ImportLegacyHrCommand.php
├── HR/
│   ├── Employees/
│   │   ├── Database/Migrations/
│   │   ├── Models/ (Department, Designation, Employee, EmployeeDocument, EmployeeEmergencyContact)
│   │   ├── Services/ (EmployeeService)
│   │   ├── Http/Controllers/ (EmployeeController)
│   │   ├── Http/Requests/
│   │   └── Routes/web.php
│   ├── Shifts/
│   │   ├── Models/ (Shift, ShiftSchedule)
│   │   └── Http/Controllers/ (ShiftController)
│   ├── Holidays/
│   │   ├── Models/ (Holiday)
│   │   └── Http/Controllers/ (HolidayController)
│   ├── Attendance/
│   │   ├── Models/ (Attendance, AttendanceSetting)
│   │   ├── Services/ (AttendanceQueryService)
│   │   └── Http/Controllers/ (AttendanceController)
│   └── Leaves/
│       ├── Models/ (LeaveType, LeaveSetting, EmployeeLeaveQuota, Leave, LeaveAttachment)
│       ├── Services/ (LeaveEligibilityService, LeaveBalanceService, LeaveWorkflowService)
│       └── Http/Controllers/ (LeaveController)
```

---

## 3. Execution Order (Dependency-Safe & Idempotent)

1. Create empty local MySQL database `pms_revamp` (`utf8mb4_unicode_ci`).
2. Add `legacy` read-only connection in `D:\pms-revamp\config\database.php` and configure `.env`.
3. Create clean, reversible Laravel migrations under each HR module in FK order:
   1. `departments`, `designations`
   2. `users` (extended columns), `employees`, `employee_documents`, `employee_emergency_contacts`
   3. `shifts`, `shift_schedules`
   4. `attendance_settings`, `attendances`
   5. `holidays`
   6. `leave_settings`, `leave_types`, `employee_leave_quotas`, `leaves`, `leave_attachments`
   7. Spatie Permission tables
4. Build idempotent Artisan command `php artisan hr:import-legacy` using `upsert` / `updateOrCreate` (never `truncate()`):
   - Logs exact source count, imported count, skipped count, and any error to `storage/logs/hr_migration.log`.
   - Validates FK integrity and orphan counts immediately after import.
5. Run automated import twice to prove **idempotency** (counts remain identical).

---

## 4. Verification Checklist

- [ ] Source vs target row counts match 100% for every migrated table.
- [ ] `employees` = `103`, `departments` = `19`, `designations` = `79`.
- [ ] `attendances` = `9,374` (`2023-08-31` → `2026-12-07`).
- [ ] `leaves` = `1,322` (`1,279` approved, `25` pending, `18` rejected).
- [ ] `leave_types` = `4` (ID `8` retains `show_counter_on_create = false`).
- [ ] `employee_leave_quotas` = `412`.
- [ ] `holidays` = `39`.
- [ ] `shifts` = `2` (`Day Off`, `General Shift`).
- [ ] Zero orphan FK records across all HR tables.
- [ ] Automated tests pass for leave eligibility, quota balance, hidden counter flag, and workflow state transitions.

---

## 5. Rollback Strategy

- All `pms_revamp` migrations implement `down()` for clean reversibility.
- Legacy `pms_updated` remains untouched and intact at all times.
- Backup dump `D:\pms_updated_backup.sql` remains available for local restore if ever needed.
