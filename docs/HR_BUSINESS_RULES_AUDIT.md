# HR Business Rules Audit (Verified from Legacy Code & DB)

Source references inspected read-only from `d:\pms.badarexposolutions.com`.

---

## 1. Leave Eligibility Rules (`LeaveType::leaveTypeCodition`)

A leave type is eligible for an employee **only if ALL** conditions pass:
1. **Probation:** `probation_end_date` is null, OR `allowed_probation == 1`, OR `probation_end_date < today`.
2. **Notice Period:** `notice_period_start_date` is null, OR `allowed_notice == 1`, OR `notice_period_start_date > today`.
3. **Gender:** `leave_type.gender` JSON is null, OR employee's `gender` is in array.
4. **Marital Status:** `leave_type.marital_status` JSON is null, OR employee's `marital_status` is in array.
5. **Department:** `leave_type.department` JSON is null, OR `employee.department_id` is in array.
6. **Designation:** `leave_type.designation` JSON is null, OR `employee.designation_id` is in array.
7. **Role:** `leave_type.role` JSON is null, OR any of user's role IDs intersects array.
8. **Effective After:** `effective_after` is null, OR `today > joining_date + effective_after (days|months)`.

---

## 2. Leave Quota & Visibility Rules

- **Allocation source:** `employee_leave_quotas.no_of_leaves` overrides `leave_types.no_of_leaves` when present.
- **Used calculation:** Count of `approved` + `pending` leaves inside the current leave cycle (`company.year_starts_from` month or employee `joining_date` if `leaves_start_from == 'joining_date'`).
  - Full day (`single` or `multiple` row): `1.0` day.
  - Half day (`duration == 'half day'`): `0.5` day.
- **Remaining:** `max(0, allocated - used)`.
- **Monthly limit:** Enforced when `monthly_limit > 0` (currently **Casual** has `monthly_limit = 2`).
- **Critical UI visibility rule (`show_counter_on_create`):**
  - **Casual (ID 1):** `1` (show quota counter)
  - **Earned (ID 3):** `1` (show quota counter)
  - **Official Meeting & Event Adjustment (ID 8):** **`0` (HIDE quota counter from UI — user must still be able to apply, but remaining balance card/pill must NOT be shown)**
  - **Sick Leave (ID 10):** `1` (show quota counter)
- **Holidays & Overlaps:** Single/multiple leave creation rejects dates that fall on a holiday (`holidays.date`) or overlap an existing non-rejected leave (except opposite half-days on the same date).

---

## 3. Leave Approval & Reporting Manager Rules

- `leave_settings.manager_permission` = `'approved'` (reporting manager can approve/reject direct reports).
- **Reporting Team filter:** `employee_details.reporting_to == current_user_id`.
- **Approval side effects:** Stores `approved_by` and `approved_at`. Rejection stores `reject_reason`.
- **Multiple-day leaves:** Share a common `unique_id` (`group_token`) across individual date rows so they can be viewed/approved individually or as a group.

---

## 4. Attendance Rules & ⚠️ Unresolved Discrepancy

From legacy `attendance_settings` and `employee_shifts`:

| Setting | `attendance_settings` (ID 1) | `employee_shifts` — General Shift (ID 2) |
|---|---|---|
| Office Start Time | `09:00:00` | `09:00:00` |
| Office End Time | **`18:00:00`** | **`17:30:00`** |
| Late Mark Duration (grace min) | **`20` min** | **`31` min** |
| Half-day Mark Time | `null` | **`12:00:00`** |
| Max Clock-ins / Day | `1` | `1` |
| Office Open Days | `[1,2,3,4,5]` (Mon–Fri) | — |
| Late Mark Count Deduction | `3` lates | — |
| Half-day Count Deduction | `2` half-days | — |

> **⚠️ Unresolved Requirement for Product Sign-Off:**  
> Legacy `attendance_settings` defines `20` min grace and `18:00` end time, while active `General Shift` (ID `2`, default shift) defines `31` min grace, `17:30` end time, and `12:00` half-day mark.  
> **Phase 2 HR MVP behavior:** Preserve both tables verbatim and **display shift-level values on employee shift records** without silently overriding either policy. Do **not** implement automatic salary/leave deduction math until management confirms the authoritative rule.

---

## 5. Employee Lifecycle & Roles

- **Employee status:** `active` (`107` users) vs `deactive` (`16` users).
- **Employment dates:** `joining_date`, `last_date`, `probation_end_date`, `notice_period_start_date`, `notice_period_end_date`.
- **Reporting line:** Self-referencing `reporting_to` on `employee_details` (`users.id`).
- **Role mapping:** Preserve all `11` legacy roles inside Spatie Laravel Permission without copying the `55,160` flat legacy `user_permissions` rows.
