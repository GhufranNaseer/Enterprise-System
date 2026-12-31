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
