# Legacy Database Audit — Badar Expo Solutions PMS

**Audit Mode:** Strictly READ-ONLY against verified local copy  
**Credentials:** Redacted (never stored in reports or logs)

---

## 1. Environment Verification

| Property | Verified Value |
|---|---|
| Legacy Codebase Path | `d:\pms.badarexposolutions.com` (READ-ONLY) |
| Legacy `APP_ENV` | `codecanyon` |
| Configured `DB_CONNECTION` | `mysql` |
| Configured `DB_HOST` / `DB_PORT` | `127.0.0.1:3306` (**local machine**) |
| Legacy Reference Database | `pms_updated` |
| Local MySQL Version | `8.4.7` (WAMP local server) |
| Local SQL Backup Found | `D:\pms_updated_backup.sql` (25.98 MB, `09 Apr 2026`) |
| Production DB Touched? | **NO — 0 writes, 0 DDL changes** |

---

## 2. Full Database Scale Summary

- **Total Tables:** `379`
- **Total Foreign Key Constraints:** `1,003`
- **Inbound FKs to `users`:** `339` (shared identity hub across all modules)
- **Inbound FKs to `teams` (Departments):** `12`
- **Inbound FKs to `employee_shifts`:** `4`
- **Inbound FKs to `attendances`:** `2`
- **Inbound FKs to `leave_types`:** `2`
- **Inbound FKs to `leaves`:** `1`
- **Inbound FKs to `designations`:** `1`

### Largest Tables in Legacy Database

| Table | Exact Row Count | Domain |
|---|---:|---|
| `biometric_raw_logs` | 181,062 | HR / Biometric Attendance |
| `biometric_error_logs` | 137,648 | HR / Biometric Attendance |
| `biometric_processed_attendances` | 76,533 | HR / Biometric Attendance |
| `user_permissions` | 55,160 | Auth / RBAC |
| `biometric_sync_histories` | 51,974 | HR / Biometric Attendance |
| `failed_jobs` | 28,358 | System Queue |
| `notifications` | 20,425 | Core Notifications |
| `attendance_audit_logs` | 19,365 | HR / Attendance |
| `attendances` | 9,374 | HR / Attendance |
| `universal_search` | 6,707 | Core Search |
| `permission_role` | 4,994 | Auth / RBAC |
| `products` | 3,150 | Inventory |
| `ticket_replies` | 2,619 | Tickets |
| `leads` | 1,863 | CRM |
| `leaves` | 1,322 | HR / Leaves |
| `daily_reports` | 1,063 | Operations |
| `tickets` | 969 | Tickets |
| `tasks` | 909 | Tasks |

---

## 3. HR & Shared Tables Exact Inventory

| Table | Row Count | Classification |
|---|---:|---|
| `companies` | 1 | Shared Core |
| `users` | 123 | Shared Core Identity (`107` active, `16` deactive) |
| `employee_details` | 103 | HR Core Profile |
| `employee_docs` | 1 | HR Documents |
| `emergency_contacts` | 4 | HR Profile |
| `awards` | 1 | HR Appreciation |
| `award_icons` | 10 | HR Lookup |
| `appreciations` | 0 | HR Appreciation |
| `visa_details` | 0 | HR Compliance |
| `passport_details` | 0 | HR Compliance |
| `skills` / `employee_skills` | 0 / 0 | HR Lookup / Pivot |
| `teams` | 19 | HR + Shared Departments |
| `employee_teams` | 0 | HR Pivot (unused) |
| `designations` | 79 | HR Lookup |
| `employee_shifts` | 2 | HR Shifts (`Day Off`, `General Shift`) |
| `employee_shift_schedules` | 1 | HR Shift Roster |
| `employee_shift_change_requests` | 0 | HR Shift Requests |
| `attendances` | 9,374 | HR Attendance (`2023-08-31` → `2026-12-07`) |
| `attendance_settings` | 1 | HR Settings |
| `attendance_audit_logs` | 19,365 | HR Attendance Audit (Phase 2+ reference) |
| `biometric_raw_logs` | 181,062 | Biometric Subsystem (do **not** duplicate blindly) |
| `biometric_processed_attendances` | 76,533 | Biometric Subsystem |
| `biometric_error_logs` | 137,648 | Biometric Diagnostics |
| `biometric_sync_histories` | 51,974 | Biometric Diagnostics |
| `leave_types` | 4 | HR Leave Catalog |
| `leave_settings` | 1 | HR Settings |
| `employee_leave_quotas` | 412 | HR Leave Balances (`103 × 4` exact) |
| `leaves` | 1,322 | HR Leave Transactions |
| `leave_files` | 0 | HR Leave Attachments |
| `holidays` | 39 | HR Calendar (`2026-01-03` → `2026-12-27`) |
| `roles` | 11 | Auth / RBAC |
| `role_user` | 153 | Auth / RBAC Pivot |
| `permissions` | 454 | Auth / RBAC |
| `permission_role` | 4,994 | Auth / RBAC Pivot |
| `user_permissions` | 55,160 | Auth / RBAC Per-User Overrides |
| `countries` | 253 | Shared Lookup |
| `module_settings` | 84 | Core Feature Flags |

---

## 4. Data Quality Findings

1. **Zero orphaned HR core records:**
   - `employee_details` orphan `user_id`: `0`
   - `employee_details` null `department_id`: `0`
   - `employee_details` null `designation_id`: `0`
   - `leaves` orphan `user_id`: `0`
   - `attendances` orphan `user_id`: `0`
2. **20 users without `employee_details`:** Expected — corresponds to client/non-employee accounts among the `123` total users (`103` employees + `20` non-employees).
3. **Leaves breakdown (`1,322` rows):**
   - By status: `approved` (`1,279`), `pending` (`25`), `rejected` (`18`)
   - By duration: `multiple` (`829`), `single` (`444`), `half day` (`49`)
4. **Leave types (`4` rows):**
   - ID `1`: **Casual** — `8` days, paid, monthly limit `2`, `show_counter_on_create = 1`
   - ID `3`: **Earned** — `15` days, paid, monthly limit `0`, `show_counter_on_create = 1`
   - ID `8`: **Official Meeting & Event Adjustment** — `30` days, paid, monthly limit `0`, **`show_counter_on_create = 0`** (intentionally hidden from UI balance counters!)
   - ID `10`: **Sick Leave** — `7` days, paid, monthly limit `0`, `show_counter_on_create = 1`
5. **Active Roles (`11` rows):** `admin` (1), `employee` (2), `client` (3), `sales` (25), `human-resource` (27), `System Admin` (29), `finance` (30), `Project Manager` (37), `Project Task Heads` (39), `operation` (40), `Sales-Finance All Leads Task-Head` (41).
6. **Raw audit artifact:** Full column-level snapshot saved locally at `storage/legacy_audit.json` (git-ignored).
