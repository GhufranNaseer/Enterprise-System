# HR MVP Implementation Summary (`D:\pms-revamp`)

## 1. Delivered Modules (Real MySQL Data)

| Module | Route(s) | Backend | React + Inertia Page |
|---|---|---|---|
| **HR / Employees** | `/employees`, `POST /employees`, `PUT /employees/{employee}` | `EmployeeController`, `Employee`, `Department`, `Designation`, `EmployeeDocument`, `EmployeeEmergencyContact` | `Pages/HR/Employees/Index.tsx` |
| **HR / Attendance** | `/attendance` | `AttendanceController`, `Attendance`, `AttendanceSetting` | `Pages/HR/Attendance/Index.tsx` |
| **HR / Leaves** | `/leaves`, `/leaves/quotas/{userId}`, `POST /leaves`, `/{leave}/approve`, `/{leave}/reject`, `DELETE /{leave}` | `LeaveController`, `LeaveEligibilityService`, `LeaveBalanceService`, `LeaveWorkflowService` | `Pages/HR/Leaves/Index.tsx` |
| **HR / Shifts** | `/shifts`, `POST /shifts` | `ShiftController`, `Shift`, `ShiftSchedule` | `Pages/HR/Shifts/Index.tsx` |
| **HR / Holidays** | `/holidays`, `POST /holidays`, `DELETE /holidays/{holiday}` | `HolidayController`, `Holiday` | `Pages/HR/Holidays/Index.tsx` |

## 2. Exact Legacy Functional Parity Preserved

- **Leave eligibility (`LeaveEligibilityService`):** Probation, notice period, gender, marital status, department, designation, role, and `effective_after` tenure rules.
- **Hidden quota visibility (`show_counter_on_create`):** Type ID `8` (*Official Meeting & Event Adjustment*) has `show_counter_on_create = false`; its balance fields are returned as `null` by `/leaves/quotas/{userId}` and omitted from the UI quota cards while remaining selectable.
- **Leave validation (`LeaveWorkflowService`):** Holiday blocking, overlap prevention, opposite half-day support, balance check, and monthly limit enforcement.
- **Multi-day grouping:** Shares `group_token` across individual date rows.
- **Approval / Rejection:** Stores `approved_by`, `approved_at`, `approve_reason`, and `reject_reason`.
- **Policy discrepancy surfaced:** Both `attendance_settings` (`20m` grace / `18:00` end) and `General Shift` (`31m` grace / `17:30` end) are preserved verbatim with an explicit UI notice awaiting sign-off.
