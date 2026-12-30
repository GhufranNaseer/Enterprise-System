# HR Migration Validation Report

**Source (Read-Only):** Local `pms_updated` (MySQL `8.4.7`)  
**Target (Write):** Local `pms_revamp` (MySQL `8.4.7`, InnoDB)  
**Importer:** `php artisan hr:import-legacy` (idempotent `upsert`, zero `truncate()`)

---

## 1. Source vs Target Exact Row Counts (Run 1 & Run 2)

| Table | Legacy Source | Run 1 Target | Run 2 Target | Status |
|---|---:|---:|---:|---|
| `departments` (from `teams`) | 19 | 19 | 19 | OK |
| `designations` | 79 | 79 | 79 | OK |
| `users` | 123 | 123 | 123 | OK |
| `roles` (Spatie) | 11 | 11 | 11 | OK |
| `employees` (from `employee_details`) | 103 | 103 | 103 | OK |
| `employee_documents` | 1 | 1 | 1 | OK |
| `employee_emergency_contacts` | 4 | 4 | 4 | OK |
| `shifts` (from `employee_shifts`) | 2 | 2 | 2 | OK |
| `shift_schedules` | 1 | 1 | 1 | OK |
| `attendance_settings` | 1 | 1 | 1 | OK |
| `attendances` | 9,374 | 9,374 | 9,374 | OK |
| `holidays` | 39 | 39 | 39 | OK |
| `leave_settings` | 1 | 1 | 1 | OK |
| `leave_types` | 4 | 4 | 4 | OK |
| `employee_leave_quotas` | 412 | 412 | 412 | OK |
| `leaves` | 1,322 | 1,322 | 1,322 | OK |

## 2. Data Quality Issues Handled Safely During Import

1. **Nullable emails on non-employee accounts:** Legacy `users` IDs `154` and `155` had `NULL` emails. Schema updated to allow nullable `users.email` (zero invented emails).
2. **Empty JSON string in `shifts.office_open_days`:** Legacy `Day Off` shift (ID `1`) stored `""` instead of `NULL`. Normalized invalid/empty JSON strings to `NULL`.
3. **Malformed zero-month datetimes in `attendances`:** Legacy rows contained `'2018-00-00 00:00:00'` and `'2009-00-00 00:00:00'` in `shift_start_time` / `shift_end_time`. Sanitized to `NULL` strictly on invalid `*-00-*` values.
4. **Storage engine:** Configured `'engine' => 'InnoDB'` in `config/database.php` for transactional FK integrity.

## 3. Foreign-Key & Orphan Validation

- Orphan `employees.user_id`: `0`
- Orphan `leaves.user_id`: `0`
- Orphan `attendances.user_id`: `0`
- All `leave_types.show_counter_on_create` flags preserved (`ID 8 = false`).
