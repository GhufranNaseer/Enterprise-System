# HR Database Mapping — Legacy (`pms_updated`) → New (`pms_revamp`)

**Strategy:** Separate target database (`pms_revamp`), managed exclusively by Laravel 13 migrations. Legacy `pms_updated` is connected **read-only** via a dedicated `legacy` connection strictly for repeatable, idempotent import commands.

**ID Preservation:** Original primary key IDs are preserved across `users`, `departments`, `designations`, `shifts`, `leave_types`, `employees`, `leaves`, `attendances`, and `holidays` so historical cross-module references remain traceable during future phases (Projects, Tasks, Work Orders, Tickets).

---

## 1. Source-to-Target Table Mapping

| Legacy Table (`pms_updated`) | Rows | New Table (`pms_revamp`) | Module | Notes |
|---|---:|---|---|---|
| `teams` | 19 | `departments` | `HR/Employees` | Renamed cleanly from legacy `teams`; preserve `id`, `parent_id`, `team_name → name`. |
| `designations` | 79 | `designations` | `HR/Employees` | Preserve `id`, `parent_id`, `name`. |
| `users` (employee subset + all 123 if auth needs clients) | 123 | `users` | `Core` | Preserve `id`, `name`, `email`, `password` (bcrypt), `status` normalized (`active` / `inactive`), `gender`, `mobile`, `image`. |
| `employee_details` | 103 | `employees` | `HR/Employees` | Clean domain table linked 1:1 to `users.id`. Preserve `id`, `user_id`, `employee_id → employee_code`, `department_id`, `designation_id`, `reporting_to → reporting_manager_id`, `joining_date`, `last_date`, `probation_end_date`, `notice_period_start_date`, `notice_period_end_date`, `marital_status`, `date_of_birth`, `address`, `about_me`. |
| `employee_docs` | 1 | `employee_documents` | `HR/Employees` | Preserve `id`, `user_id`, `name`, `filename`, `hashname`. |
| `emergency_contacts` | 4 | `employee_emergency_contacts` | `HR/Employees` | Preserve `id`, `user_id`, `name`, `email`, `mobile`, `relationship`, `address`. |
| `employee_shifts` | 2 | `shifts` | `HR/Shifts` | Preserve `id`, `shift_name → name`, `shift_short_code → short_code`, `color`, `office_start_time`, `office_end_time`, `halfday_mark_time`, `late_mark_duration`, `clockin_in_day`, `office_open_days`. |
| `employee_shift_schedules` | 1 | `shift_schedules` | `HR/Shifts` | Preserve `id`, `user_id`, `date`, `employee_shift_id → shift_id`. |
| `attendance_settings` | 1 | `attendance_settings` | `HR/Attendance` | Single normalized row for org-wide defaults. |
| `attendances` | 9,374 | `attendances` | `HR/Attendance` | Preserve `id`, `user_id`, `employee_shift_id → shift_id`, `clock_in_time`, `clock_out_time`, `clock_in_ip`, `clock_out_ip`, `working_from`, `late` (`yes/no → bool`), `half_day` (`yes/no → bool`), `work_from_type`, `overwrite_attendance`. |
| `leave_types` | 4 | `leave_types` | `HR/Leaves` | Preserve `id`, `type_name → name`, `color`, `no_of_leaves → annual_quota`, `paid` (`bool`), `monthly_limit`, `show_counter_on_create` (`bool`), `allowed_probation` (`bool`), `allowed_notice` (`bool`), `effective_after`, `effective_type`, JSON restriction columns (`gender`, `marital_status`, `department`, `designation`, `role`). |
| `leave_settings` | 1 | `leave_settings` | `HR/Leaves` | Single config row (`manager_permission`). |
| `employee_leave_quotas` | 412 | `employee_leave_quotas` | `HR/Leaves` | Preserve `id`, `user_id`, `leave_type_id`, `no_of_leaves → allocated_days`. |
| `leaves` | 1,322 | `leaves` | `HR/Leaves` | Preserve `id`, `user_id`, `unique_id → group_token`, `leave_type_id`, `duration` (`single`/`multiple`/`half day`), `half_day_type`, `leave_date`, `reason`, `reject_reason`, `status` (`pending`/`approved`/`rejected`), `approved_by`, `approved_at`, `added_by`. |
| `leave_files` | 0 | `leave_attachments` | `HR/Leaves` | Schema ready for future uploads. |
| `holidays` | 39 | `holidays` | `HR/Holidays` | Preserve `id`, `date`, `occassion → occasion`, `event_id` (nullable), `department_id_json`, `designation_id_json`, `employment_type_json`. |
| `roles` + `role_user` | 11 / 153 | Spatie `roles` + `model_has_roles` | `Core` | Map legacy role names cleanly into Spatie Laravel Permission v8. |

---

## 2. Tables Intentionally Deferred / Excluded from HR MVP

| Legacy Table | Rows | Reason |
|---|---:|---|
| `biometric_raw_logs` | 181,062 | Device integration layer — keep in `pms_updated` read-only until Biometric phase. |
| `biometric_error_logs` | 137,648 | Diagnostic logs, not required for HR MVP. |
| `biometric_processed_attendances` | 76,533 | Reconcile separately during Biometric phase. |
| `biometric_sync_histories` | 51,974 | Diagnostic logs. |
| `attendance_audit_logs` | 19,365 | Preserve in `pms_updated`; migrate only if historical audit viewer is requested. |
| `user_permissions` | 55,160 | Worksuite's flat permission matrix — do **not** copy verbatim; replace with clean Spatie role/permission policies. |
| `visa_details` / `passport_details` / `skills` / `employee_teams` | 0 each | Empty in legacy DB — defer until needed. |

---

## 3. Data Transformations & Edge Cases

1. **Boolean normalization:** Legacy string enums (`'yes'` / `'no'`) on `attendances.late`, `attendances.half_day`, etc. → MySQL `BOOLEAN` (`true` / `false`).
2. **User status:** Legacy `'deactive'` → `'inactive'`; `'active'` → `'active'`.
3. **Non-employee users (`20` rows):** Imported into `users` with `is_employee = false` so historical FKs (`created_by`, `approved_by`) never orphan.
4. **Spelling cleanup:** Legacy `holidays.occassion` → `holidays.occasion`; `teams.team_name` → `departments.name`.
5. **Hidden leave quota flag:** `leave_types.show_counter_on_create = 0` (ID `8`: *Official Meeting & Event Adjustment*) MUST be preserved strictly as `false`.
