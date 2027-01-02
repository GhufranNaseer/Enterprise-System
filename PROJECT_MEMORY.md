# PMS Revamp — Project Memory & Notes

## Environments & Running Ports
- **Live ERP (`Pms-badarexpo`)**:
  - Path: `C:\Users\USER\Downloads\Pms-badarexpo`
  - URL: `http://127.0.0.1:8000` (PHP 8.2.29)
  - Status: Currently live and used by employees/company for daily business operations. **Do not break or disrupt.**
- **Revamp (`Pms-Revemp`)**:
  - Path: `C:\Users\USER\Downloads\Pms-Revemp`
  - URL: `http://127.0.0.1:8001` (Laravel `server.php`, PHP 8.3.28)
  - Database: `pms_revemp` (MySQL imported from `Pms-badarexpo` for schema & real data; always verify column names against the imported schema).
  - Status: Active revamp workspace to fix UI issues and resolve technical debt.

## Goals
- Fix UI/UX issues from the live ERP.
- Eliminate technical debt and modernize the codebase in `Pms-Revemp`.

## Conversation Log & Decisions
- **2026-12-30**: Initialized `PROJECT_MEMORY.md` to track context, decisions, and progress across sessions.
- **2026-12-30 — Migration Strategy & First Target**:
  - **Approach**: Migrate modules one-by-one from `Pms-badarexpo` to `Pms-Revemp`.
  - **Rules**: Preserve exact functionality, business logic, workflow requirements, functional requirements, and non-functional requirements from `Pms-badarexpo`, while re-implementing them using `Pms-Revemp`'s new architecture, tech stack, modern UI, and best practices.
  - **First Module**: **HR Module — Attendance Page**.
- **2026-12-30 — HR Attendance Module Completed**:
  - Added `attendance_audit_logs` table & `edit_reason` column (`2026_12_30_180000_add_attendance_audit_logs_and_edit_reason.php`).
  - Implemented all 7 views in `AttendanceController` & `Index.tsx`: `summary`, `by_member`, `by_hour`, `list`, `by_map_location`, `today`, `audit_logs`.
  - Added `show-day` detail drawer, CSV `import` & `import-template`, filtered `export`, `bulkMark` (Attendance or Leave, skipping holidays/leaves/day-offs/pre-joining), `clockin_in_day` & overlap checks, and audit logging.
  - Verified with `AttendanceTest` (5 passed, 22 assertions) and `npm run build` (clean).
- **2026-12-30 — HR Leave Module & Cross-Module Integration**:
  - Replaced Attendance filter dropdowns with Shadcn `<Select>` for theme consistency.
  - Extended `LeaveController` & `Leaves/Index.tsx` with `All Leaves`, `My Leaves` (`personal`), `Calendar View` (`calendar`), `bulkAction` (approve/reject/delete), and `related` (`group_token`) endpoint.
  - **Employee ↔ Leave ↔ Attendance Integration**: Approved leaves automatically reflect in `AttendanceController::index` (summary/by_member/by_hour/today) and are skipped in `AttendanceController::bulkMark`.
- **2026-12-30 — Centralized Settings Module**:
  - Created `SettingsController` (`app/Modules/Core/Http/Controllers/SettingsController.php`) & `Core/Settings/Index.tsx`.
  - Manages **Attendance Settings** (office times, half-day mark, late grace, max clock-ins, default shift, open days), **Leave Settings** (`leaves_start_from`, `year_starts_from`, `manager_permission`), and **Leave Types** CRUD.
- **2026-12-30 — Per-Employee Module Permissions**:
  - Added `EmployeeController::permissions` & `updatePermissions` (`GET/POST /employees/{employee}/permissions`) backed by `spatie/laravel-permission`.
  - Added **Permissions** tab inside `Employees/Index.tsx` detail drawer showing role-inherited vs direct permissions with save support.
- **2026-12-31 — Full `Pms-badarexpo` Scoped RBAC, 11 Roles, 35 Modules, 454 Permissions & Full Employee Profile**:
  - Created `2026_12_30_200000_upgrade_rbac_to_badarexpo_scoped_permissions.php` (`permission_modules`, `role_permission_scopes`, `user_permission_scopes`, `permissions.allowed_permissions/is_custom/display_name`, `roles.display_name`, `users.customised_permissions`).
  - Added `php artisan hr:sync-badarexpo-rbac` (`app/Console/Commands/SyncBadarexpoRbac.php`) and synced directly from `pms_badar`:
    - **19 Departments**, **82 Designations**, **112 Employees** (`employee_code`, `department_id`, `designation_id`, `reporting_manager_id`, `added_by`, `is_employee=1`).
    - **11 Roles** (`admin`, `employee`, `client`, `sales`, `human-resource`, `System Admin`, `finance`, `Project Manager`, `Project Task Heads`, `operation`, `Sales-Finance All Leads Task-Head`) + **163 role assignments**.
    - **35 Modules**, **454 Permissions** (standard 4 CRUD + expandable `More ⌄` custom sub-permissions with exact `allowed_permissions` options: `All`, `Added`, `Owned`, `Added & Owned`, `None`), **4,994 Role Permission Scopes**, and **59,700 Individual User Permission Scopes** (including **Syed Suleman Ahmed**, **Farzan Naseer**, **Muhammad Ghufran**).
  - Rebuilt `/roles-permissions` (`Pages/System/Roles/Index.tsx`) and created full Employee Profile page `/employees/{employee}` (`Pages/HR/Employees/Show.tsx`) + shared `PermissionMatrixTable.tsx` with `More ⌄` sub-permissions, `Reset Permissions` to role defaults, and Admin lock notice.
  - Enforced granular `all / added / owned / both / none` scopes across `EmployeeController`, `AttendanceController`, `LeaveController`, `SettingsController`, `RoleController`, and `AppLayout.tsx` sidebar navigation.
- **2026-12-31 — Global Route Permission Middleware & Sub-Module CRUD Enforcement**:
  - Added global `EnforceModulePermissions` middleware (`app/Http/Middleware/EnforceModulePermissions.php`) registered in `bootstrap/app.php` covering all ERP route names (`employees.*`, `departments.*`, `designations.*`, `attendance.*`, `leaves.*`, `shifts.*`, `holidays.*`, `settings.*`, `roles.*`, and all other module routes).
  - Enforced `view/add/edit/delete` sub-permissions and UI `can` button guards in `DepartmentController` (`Departments/Index.tsx`), `DesignationController` (`Designations/Index.tsx`), `HolidayController` (`Holidays/Index.tsx`), `ShiftController` (`Shifts/Index.tsx`), plus record-level ownership guards in `EmployeeController::update` and `LeaveController::store/update/approve/reject/destroy/bulkAction`.
  - Verified with `ScopedPermissionsTest` & `AttendanceTest` (`6 passed, 77 assertions`) and clean `npm run build`.
- **2026-12-31 — Horizontally Scrollable Employee Tabs + Global & Individual Leave Quota Parity (`Pms-badarexpo` Sync)**:
  - **Responsive Horizontally Scrollable Tabs & Drawer Containment**:
    - Upgraded `resources/js/components/ui/tabs.tsx` & `resources/css/app.css` (`.erp-tablist-scroller`) with single-row `flex-nowrap overflow-x-auto max-w-full min-w-0`, scroll-driven edge fade masks (`@property --fade-start` / `--fade-end` + `IntersectionObserver` fallback), thin accessible scrollbars (`scrollbar-width: thin; scrollbar-color` + WebKit fallback), active tab auto-scroll reveal, and non-color `aria-selected` underline indicator.
    - Added `min-w-0 overflow-x-hidden` to `ActionDrawer.tsx` body and updated `Employees/Index.tsx` & `Employees/Show.tsx` tabs so mobile and desktop never clip tabs or overflow the drawer, even as more tabs are added.
  - **Database Migration & `pms_badar` Live Leave Quota Sync**:
    - Added `2026_12_31_031500_add_leave_cycle_columns_to_leave_settings.php` (`leaves_start_from`, `year_starts_from` on `leave_settings`).
    - Added `php artisan hr:sync-badarexpo-leaves` (`app/Console/Commands/SyncBadarexpoLeaves.php`) and synced live `pms_badar` data into `pms_revemp`:
      - `leave_settings`: `leaves_start_from = year_start`, `year_starts_from = 7` (July fiscal cycle), `manager_permission = approved`.
      - `leave_types`: `Casual` (`8` days, monthly limit `2`, `#0F29C0`), `Earned` (`15` days, `#B078C6`), `Official Meeting & Event Adjustment` (`60` days, badge `EA`, counter hidden on apply), `Sick Leave` (`7` days, badge `S`, `#16813D`), with full `Entitlement` & `Applicability` JSON rules.
      - `employee_leave_quotas`: Synced all `448` rows including all `29` individual custom employee overrides (e.g., Hasan Zaidi `5/5/30`, Faisal Naseer `7/20/30`, Zohaib Abdul Baqi `22`).
    - Upgraded `LeaveBalanceService` to respect `LeaveSetting` fiscal/joining cycle bounds and support admin quota management details (`default_quota`, `is_custom`, `is_eligible`, hidden counter visibility for authorized HR/Admin).
  - **Global Leave Type Settings (`/settings?tab=leave_types`) & Individual Employee Quota Adjustment**:
    - Upgraded `SettingsController` & `Pages/Core/Settings/Index.tsx` with `Leaves Type Settings` table, **3-tab Add/Edit Leave Type drawer (`General`, `Entitlement`, `Applicability`)**, smart employee quota propagation (`preserve_custom` vs `overwrite_all` vs `none`), and **Sync All Employee Quotas** action.
    - Added `PUT /employees/{employee}/leave-quotas/{leaveType}` & `POST /employees/{employee}/leave-quotas/reset` guarded by `update_leaves_quota` / `manage_leave_setting`, plus shared `EmployeeLeaveQuotasPanel.tsx` inside both `/employees/{employee}?tab=quotas` and `/employees` quick-view drawer `Leaves Quota` tab.
- **2026-12-31 — Merged Contributor Commit `85fd5a3` (`origin/main`) into `Pms-Revemp`**:
  - Integrated Uzair Baig's 4th commit (`85fd5a3`: `DashboardController` + live `Dashboard/Index.tsx`, `PageSkeleton` global navigation loading states, `/components` showcase + 9 reusable UI/ERP components including TipTap `RichTextEditor`, `DataTable`, `KanbanBoard`, `InteractiveCalendar`, `MultiSelect`, `DateRangePicker`, `TimePicker`, `TagInput`, `FileLightbox`).
  - Combined `EmployeeController@show` & `Employees/Show.tsx` so Employee Profiles now include Uzair's `Direct Reports` card and `Attendance` tab (`attendanceStats` + `attendances`) alongside our horizontally scrollable tabs, `EmployeeLeaveQuotasPanel`, and 35-module Badarexpo Scoped RBAC `PermissionMatrixTable`.
  - Fixed `AppLayout.tsx` `My Profile` link to use `user.employee_id` (preventing ID mismatch when `users.id != employees.id`) and `DashboardController.php` half-day duration calculation (`'half day'` / `'half_day'`).
  - Pushed 5 clean module-wise commits (`b5f24fd`..`b19a12d`) to `origin/main` (`https://github.com/GhufranNaseer/Enterprise-System.git`).
- **2026-12-31 — Automatic Gravatar Email Avatar Lookup (Merged & Pushed to `origin/main` as `49aab04`)**:
  - Upgraded `User::getImageUrlAttribute()` (`app/Models/User.php`) to resolve Gravatar (`https://www.gravatar.com/avatar/{md5(email)}?s=200&d=404`) automatically when no uploaded local image exists, and ensured `email` is eager-loaded in `EmployeeController`, `LeaveController`, and `DashboardController` + graceful `onError` initials fallback in `AvatarUpload.tsx`.
  - Merged `feat/gravatar-avatars` into `main` and pushed commit `49aab04` to `origin/main` on GitHub (`https://github.com/GhufranNaseer/Enterprise-System.git`).
- **2026-12-31 — Employees Default `Active` Status Filter & Full `Pms-badarexpo` Leaves Module Parity (SQL + Backend + UI)**:
  - **Employees Page Default `Active` Filter**:
    - Updated `EmployeeController@index` (`app/Modules/HR/Employees/Http/Controllers/EmployeeController.php`) so `/employees` defaults `$status` to `'active'` instead of `'all'` (accepting `['active', 'inactive', 'all']`).
    - Updated `resources/js/Pages/HR/Employees/Index.tsx` status dropdown (`Active`, `Inactive`, `All Status`) and added `Clear Filters` whenever filters diverge from default `Active`.
  - **SQL & Data Sync (`pms_badar` -> `pms_revemp`)**:
    - Upgraded `php artisan hr:sync-badarexpo-leaves` (`app/Console/Commands/SyncBadarexpoLeaves.php`) to sync all `1,500` leave rows from `pms_badar.leaves`, mapping `unique_id -> group_token` (`937` multi-day rows linked), `leave_types.paid -> leaves.paid`, and `manager_status_permission`.
  - **Full `Pms-badarexpo` Leaves Backend & Frontend Parity (`/leaves`)**:
    - Rewrote `LeaveController.php`, added attachment download/delete & `pre-approve` routes in `routes/web.php`, and updated `EnforceModulePermissions.php` so direct Reporting Managers can approve/pre-approve/reject direct reports according to `LeaveSetting.manager_permission` (`approved` | `pre-approve` | `cannot-approve`).
    - Rebuilt `resources/js/Pages/HR/Leaves/Index.tsx` with:
      1. Interactive clickable KPI status cards (`All Requests`, `Pending Review`, `Approved`, `Rejected`) counting grouped requests.
      2. `All Leaves` | `My Leaves` (with personal quota balance progress cards) | `Calendar View` + `Reporting Team (N)` toggle + full filter command bar (`Search`, `Employee` combobox, `Leave Type`, `Status`, `From/To Date`, `Today/Week/Month/Year` presets, active filter chips & `Clear Filters`).
      3. Semantic accessible sortable 9-column table (`Checkbox`, `Employee` with avatar/profile link/`It's You`/`Team` pills, `Leave Date` with multi-day range/Today-Tomorrow tag/attachments count, `Duration` with `X leaves` & half-day slot pills, `Leave Status` with `Pre-Approved` & `View Status`, `Approved By` with avatar/designation, `Leave Type`, `Paid`, and inline `Approve`/`Pre-Approve`/`Reject` + overflow menu).
      4. Upgraded **Apply / Assign Leave Drawer** (live employee quota cards, `Single`/`Multiple`/`First Half`/`Second Half`, live working-days & skipped-holidays counter, `Initial Status` for approvers, `2000`-char counter, multi-file attachments, `Save & Add Another` + `Submit Leave`), **Edit Leave Drawer** (with duration & attachment upload/removal), and **View Details & Related Multi-Day Leaves Drawer** (day-by-day single vs batch `group` approve/pre-approve/reject/delete).
    - Verified with `LeavesModuleParityTest`, `LeaveQuotaSettingsTest`, `ScopedPermissionsTest`, and `AttendanceTest` (`11 passed, 175 assertions`) and clean `npm run build`.
    - Committed and pushed cleanly to `origin/main` (`https://github.com/GhufranNaseer/Enterprise-System.git`):
      - `194fdf4` — `feat(employees): default status filter to Active with quick Clear Filters reset`
      - `32b46be` — `feat(leaves): full Badarexpo SQL & UI parity with multi-day grouping, manager pre-approval & attachments`
- **2026-12-31 — Full `Pms-badarexpo` Attendance Module Parity (SQL Sync + Asia/Karachi Timezone + RBAC + Deductions + 22,772 Audit Logs)**:
  - **SQL Audit & Live Sync (`php artisan hr:sync-badarexpo-attendance`)**:
    - Created migration `2026_12_31_123000_add_badarexpo_fields_to_attendance_audit_logs.php` (`device_sn`, `ip_address`, `changed_fields` JSON) and command `app/Console/Commands/SyncBadarexpoAttendance.php`.
    - Fixed critical historical data gaps between `pms_badar` and `pms_revemp`:
      1. Synced `2` Shifts (`Day Off`, `General Shift` `09:00`–`17:30`, half-day mark `12:00`, late grace `31m`, Mon–Sat `[1..6]`, `short_code = GS`), `attendance_settings` (`default_shift_id = 2`, `late_mark_count_deduction = 3`, `half_day_count_deduction = 2`), `1` Shift Schedule, and `40` Holidays.
      2. Re-synced all **`10,085` Attendances** restoring `2,505` `late = 1` flags, `603` `half_day = 1` flags, `shift_id`, `added_by`, `source` (`biometric` / `manual_admin` / `employee_self`), and biometric device serials (`SYZ8241200977` / `SYZ8241200890`).
      3. Synced all **`22,772` Attendance Audit Logs** with `device_sn`, `ip_address`, and `changed_fields` JSON diffs.
      4. Fixed validation bug in `SettingsController@updateAttendance` (`exists:shifts,id` instead of `exists:employee_shifts,id`).
  - **Timezone (`Asia/Karachi` PKT ↔ UTC), Deductions & Scoped RBAC Parity**:
    - Aligned `AttendanceController`, `EmployeeController@show`, and `DashboardController` to convert UTC-stored `clock_in_time` / `clock_out_time` to `Asia/Karachi` (`UTC+5`) for display and convert local `HH:mm` inputs to UTC on save.
    - Implemented Badarexpo's exact **Net Payable Days & Deduction formula** (`floor(lateCount / lateRatio)` + `floor(halfDayCount / halfDayRatio)`) in Summary & By-Member views.
    - Enforced full Scoped RBAC (`view_attendance`, `add_attendance`, `edit_attendance`, `delete_attendance`, `view_attendance_logs`) including **Reporting Manager (`reporting_manager_id`) visibility & edit access** for direct reports + `Reporting Team (N)` filter toggle + optional Employee Self `Clock In / Clock Out` endpoints (`/attendance/clock-in`, `/attendance/clock-out`).
  - **Revamped Dark/Light Theme Attendance UI (`resources/js/Pages/HR/Attendance/Index.tsx`)**:
    - Upgraded all 7 views (`Summary` with sticky employee/header matrix, weekday subheaders & payable column; `By Member`; `By Hour`; `List View` with biometric fingerprint & device SN; `Map Location`; `Today Overview`; and `Audit Logs` with `old → new` field diff pills & source/action filters) + searchable Employee Combobox, auto-detect Late/Half-Day toggle, and Bulk Mark by Date Range or Entire Month.
    - Committed and pushed `AGENTS.md` (`bb2a4fc`) and Attendance Parity (`fb691f1`) to `origin/main`.
- **2027-01-01 — Complete HR Vertical + System Settings + Live HR Reports (100% `AGENTS.md` Modular Architecture & `Pms-badarexpo` Zero-Gap Parity)**:
  - **Strict `AGENTS.md` Modular Architecture Refactor (Backend & Frontend)**:
    - Split all fat HR & Core Settings controllers and pages into single-responsibility sub-controllers (`Http/Controllers/*`), dedicated `FormRequest` classes (`Http/Requests/*`), domain `Services/*`, module-level `routes.php` files (included cleanly from `routes/web.php`), and frontend `types.ts` + lean `Index.tsx` + `components/*` panels across `Employees`, `Attendance`, `Leaves`, `Settings`, `Shifts`, `Holidays`, and `Reports`.
    - Added semantic accessible `resources/js/components/ui/switch.tsx` (`role="switch"`) with full Dark/Light mode token support.
  - **Centralized HR Attendance Settings Parity (`/settings?tab=attendance`)**:
    - Added migration `2027_01_01_070000_add_full_badarexpo_hr_settings_and_roster_columns.php` and synced directly from `pms_badar.attendance_settings`: `late_mark_count_deduction`, `half_day_count_deduction`, `auto_clock_in`, `auto_clock_in_location`, `save_current_location` (GPS toggle), `ip_check` + `ip_address` JSON whitelist (enforced live in `AttendanceBulkClockController@selfClockIn`), `radius_check` + `radius` meters, `week_start_from`, `allow_shift_change`, and `alert_after_status` + `alert_after` reminder minutes.
  - **Shifts CRUD, Monthly Employee Shift Roster (`/shifts`) & Holidays Tools (`/holidays`)**:
    - Built full Shifts CRUD (`POST /shifts`, `PUT /shifts/{shift}`, `POST /shifts/{shift}/default`, `DELETE /shifts/{shift}` with default/Day-Off/in-use safeguards, `early_clock_in`, `halfday_mark_time`, `late_mark_duration`, `clockin_in_day`, `office_open_days`), removed legacy warning banner, and added Monthly Employee Shift Roster matrix (`ShiftRosterController` + `ShiftRosterService` + `ShiftRosterMatrix.tsx`) with single-cell & Bulk Assign Shift / Day Off drawers synced directly with Attendance calculations.
    - Upgraded `/holidays` with Edit Holiday (`PUT /holidays/{holiday}` guarded by `edit_holiday`), Year & Month filters + List/By-Month grouped view, and "Mark Default Weekly Holidays" generator (`POST /holidays/mark-defaults`, skipping existing holiday dates).
  - **Org Hierarchy (`parent_id`), Employee Lifecycle Dates, Documents/Contacts Polish & CSV Import**:
    - Synced and exposed `parent_id` hierarchy in `DepartmentController` (`Departments/Index.tsx`) and `DesignationController` (`Designations/Index.tsx`) with ancestor cycle prevention, Parent `<Select>`, and `parent → child` badges.
    - Synced employee lifecycle dates (`probation_end_date`, `notice_period_start_date`, `notice_period_end_date`, `last_date`) from `pms_badar.employee_details` via `hr:sync-badarexpo-rbac`, exposed them across `EmployeeFormDrawer.tsx`, `EmployeeQuickDrawer.tsx`, & `Employees/Show.tsx`, and verified wiring with `LeaveEligibilityService`.
    - Added Employee Document Edit & Download (`PUT/GET /employees/{employee}/documents/{document}`) enforcing `view_documents`, `add_documents`, `edit_documents`, `delete_documents`, Emergency Contact Edit (`PUT /employees/{employee}/contacts/{contact}`), Employee Deactivation (`DELETE /employees/{employee}`), and Employees CSV Import + Sample Template (`POST /employees/import`, `GET /employees/import-template`).
  - **Live HR Reports (`/reports`)**:
    - Built `app/Modules/HR/Reports/` (`ReportController`, `AttendanceReportService`, `LeaveReportService`, `routes.php`) and `resources/js/Pages/HR/Reports/` (`Index.tsx`, `types.ts`, `AttendanceReportPanel.tsx`, `LeaveReportPanel.tsx`) enforcing `view_attendance_report` and `view_leave_report` scopes (`all/added/owned/both/none`), date-range Present/On-Time/Late/Half-Day/Leaves/Absent/Hours/Deductions/Net Payable analytics, Employee Leave Quota & Breakdown drawer (`/reports/leaves/{user}`), and streaming CSV exports (`/reports/attendance/export`, `/reports/leaves/export`).
  - **Holidays Calendar, Shift Change Requests, Geo-Fence Radius, Notice Board & Core System Settings**:
    - Added Monthly Calendar View (`List | By Month | Calendar`) with click-to-add/edit on `/holidays`.
    - Added **Employee Shift Change Requests** (`/shifts?tab=change_requests`) with manager/admin approval & automatic `ShiftSchedule` sync.
    - Added **Company Business Addresses** (`/settings?tab=business_addresses`) & Haversine **Geo-Fence Radius Enforcement** in `AttendanceBulkClockController@selfClockIn`.
    - Added **Notice Board** (`/notices`) with department targeting, Scoped RBAC, and mark-as-read tracking (`notice_views`).
    - Added **Company & App Settings**, **Profile & Security**, and **Module Visibility Settings** tabs in `/settings`.
    - Completed 5 HR Quick-Win parity items: `LeaveType::show_in_report_grid`/`show_in_report_csv` filtering in `LeaveReportService`, `shifts.early_clock_in` enforcement in `selfClockIn`, Notices `Read By` users modal, Attendance Report row-click breakdown drawer (`/reports/attendance/{user}`), and `Request Shift Change` button in `Employees/Show.tsx`.
    - Added **Observers, Events, Notifications & Crons Scan** + **Pre-Code Audit Checklist** to `AGENTS.md`, and implemented **Core Notifications & SMTP System** (`/settings?tab=smtp`, `/settings?tab=notifications`, live top-bar Bell dropdown in `AppLayout.tsx`, `SystemNotificationService` wired into Leaves, Shift Change Requests, and Notice Board).
    - Added 4 Scheduled HR Artisan Commands (`hr:auto-clock-in`, `hr:send-attendance-reminder`, `hr:send-monthly-attendance-report`, `hr:deactivate-exited-employees` in `routes/console.php`) and wired `company_settings.date_format` in Holidays/Notices + `week_start_from` in Shifts.
    - Closed Notifications & SMTP cross-check gaps: added `Send Test Email` (`POST /settings/smtp/test`), wired `LeaveController@store` and `LeaveDecisionController@reject` notifications, and added `attendance-reminder` + `monthly-attendance-report` to `NotificationSetting::defaultEvents()`.
    - Closed Batch 2 Cron gaps: added per-user daily `Cache::add` guard in `SendAttendanceReminder` and `monthly_report` + `monthly_report_roles` columns/wiring in `attendance_settings` & `SendMonthlyAttendanceReport`.
    - Closed Final HR & Settings gaps: added `OrgHierarchyTree` (`Table | Org Chart` toggle) on `/departments` & `/designations`, Company Logo upload on `/settings?tab=company`, and live `BiometricWebhookController` (`POST /attendance/biometric/punch`).
    - Completed Inertia lazy closures (`fn () => ...`) & partial reloads (`only: [...]`) across all HR modules, dynamic `AttendancePolicyService::companyTimezone()`, `save_current_location` GPS enforcement, and `weekStartFrom` prop in `ShiftRosterMatrix`.
  - **2027-01-02 — Biometric Module (`/biometric`)**:
    - Created `biometric_devices`, `employee_biometric_mappings`, `biometric_raw_logs`, and `biometric_sync_histories` tables (`2027_01_02_050000_create_biometric_module_tables.php`).
    - Built `app/Modules/HR/Biometric/` (`BiometricController`, 4 models, `routes.php`), `resources/js/Pages/HR/Biometric/{Index.tsx, types.ts}` (Devices, Employee Mappings, Raw Logs, Sync History), sidebar link in `navigation.ts`, and `BiometricModuleTest.php`.
- **Biometric Full 8-Tab Parity & Modular Split**: Added `BiometricProcessingService`, `WebhookController` (`POST /api/biometric/webhook`), `hr:sync-badarexpo-biometric` SQL sync (2 devices, 94 mappings, 200 raw logs, 200 sync histories, 18 error logs, 81 processed attendances), exact 12 biometric RBAC permissions, and split `resources/js/Pages/HR/Biometric/` into lean `Index.tsx`, `types.ts`, and 5 `components/*` (Dashboard, Devices, Machine Users, Mappings, Raw Logs, Sync History, Commands, Reports).
- **Biometric Full Parity Verified (`963e87a`)**: Synced 2 devices (`SYZ8241200890`, `SYZ8241200977`), 94 mappings, 186,002 raw logs, 56,985 sync histories, 70 error logs, and 83,632 processed attendances via `hr:sync-badarexpo-biometric --limit=0`. Added `config/biometric.php`, `DebounceService`, `ShiftWindowResolver` (with overnight shift pairing), `MiddlewareClient`, `routes/console.php` schedules, `module_settings` (`biometric`), `paginate(25)` + `PaginationBar` across all tabs, and `Error Logs` + `Reports` (`biometric_processed_attendances`) parity.
