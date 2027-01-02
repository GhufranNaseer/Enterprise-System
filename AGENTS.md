---
description: Mandatory engineering architecture, Badarexpo-to-Revemp migration workflow, RBAC security, and clean modular coding standards for Enterprise-System (Pms-Revemp).
---

# AGENTS.md — PMS Revamp Engineering & AI Agent Constitution

This file defines **strict, non-negotiable rules** for every AI coding agent and developer working in this repository (`Enterprise-System` / `Pms-Revemp`). Read and follow this document **automatically before executing any task**.

---

## 1. System Context & Zero-Disruption Boundary

1. **Legacy Production Reference (STRICTLY READ-ONLY)**:
   - **Codebase**: `Pms-badarexpo` (local machine path e.g. `C:\Users\USER\Downloads\Pms-badarexpo` or `D:\pms.badarexposolutions.com`, port `8000`).
   - **Database**: MySQL `pms_badar`.
   - **Rule**: `Pms-badarexpo` runs live company operations (biometric machines, HR, finance, procurement). **NEVER modify, delete, or run destructive queries against `Pms-badarexpo` or `pms_badar`.** Use it strictly as the read-only source of truth for business logic, workflows, edge cases, and live data sync.

2. **Modern Target ERP (ACTIVE WORKSPACE)**:
   - **Codebase**: `Pms-Revemp` (`https://github.com/GhufranNaseer/Enterprise-System.git`, port `8001`).
   - **Database**: MySQL `pms_revemp` (PHP 8.3+, Laravel 13, Inertia.js v3, React 19, TypeScript 7, Tailwind CSS v4, Shadcn/Radix UI, Spatie Permission + Granular Scoped RBAC).
   - **Persistent Project Memory**: Always read `PROJECT_MEMORY.md` at the start of a task for historical context, and update `PROJECT_MEMORY.md` upon completing a feature or architectural change.

---

## 2. Mandatory 5-Phase Workflow for Every Module / Feature

Whenever asked to build, migrate, fix, or enhance any ERP module (HR, CRM, Projects, Tasks, Work Orders, Finance, Inventory, Procurement, Settings, Reports, Biometric, etc.), execute these 5 phases **without waiting to be reminded**:

### Phase 1 — Deep Legacy Codebase Audit (`Pms-badarexpo`)
- Locate and read all corresponding files in `Pms-badarexpo`: Controllers, Livewire components, `Modules/*` plugins, Models, Observers, FormRequests, DataTables, Exports/Imports, Blade/AJAX modals, and Settings views.
- Extract **100% of business rules**: formulas, status state machines, manager approval/pre-approval flows, validation constraints, policy deductions, and UI actions. Nothing functional may be missed; no unrequested bloat may be invented.
- **UI Views, Sub-Tabs & Controls Parity Checklist (MANDATORY)**:
  - Before implementing any module, list **all** `Pms-badarexpo` Blade/Livewire views, sub-tabs, view-mode toggles (e.g., `List View`, `Calendar View`, `By Month`, `Summary`, `By Member`, `By Hour`, `Audit Logs`), modals/drawers, bulk actions, and Settings sub-tabs.
  - Design must use `Pms-Revemp`'s modern Shadcn/Tailwind design system (never copy legacy Bootstrap markup), **but every single UI view, tab, filter, and interactive action from `Pms-badarexpo` MUST be 100% present**.
- **Observers, Events, Notifications & Crons Scan**:
  - For every module, also scan `Pms-badarexpo`'s `app/Observers/`, `app/Events/`, `app/Notifications/`, and `app/Console/Commands/` so no automated side-effect, email/in-app notification, or scheduled job is missed.
- **Pre-Code Audit Checklist**:
  - Before writing code for any new module, verify a 1-page checklist covering its Controllers, Views/Tabs, Settings, Notifications, and Crons.
- **Component-Level Rendering & Anti-Reload Optimization**:
  - **No Unnecessary Page Reloads**: Never call `router.get()` just to switch local tabs when props are already present; update local state and use `window.history.replaceState` for URL sync, or use Inertia partial reloads (`only: [...]`) when fetching fresh server data.
  - **Isolated Component State**: Keep form state (`useForm`) and heavy sub-panels inside their own dedicated components (e.g. `components/*Panel.tsx`) so unrelated sibling panels do not re-render when one panel updates.
- **Zero Fake / Demo / Unwired Controls (Hard Gate)**:
  - No setting column or validation is considered complete unless its **UI control**, **runtime consumer** (controller/service/cron), and **PHPUnit test** all three exist.
  - No UI toggle, button, or filter may be dummy/demo; every control MUST be wired to a real DB/service action.
  - Any value (`timezone`, `date_format`, `time_format`, `currency`, deduction ratios, limits) stored in a `*_settings` table MUST NEVER be hardcoded — always read it dynamically from the settings table with a safe fallback.
- **Performance, Partial Reloads & DB Optimization Rule**:
  - Every filter, search, sort, and pagination `router.get()` call MUST use Inertia Partial Reloads (`only: [...]`) so static dropdowns/headers are not reloaded.
  - Wrap static/dropdown props (`employees`, `departments`, `designations`, `shifts`, `leaveTypes`) in Inertia lazy closures (`fn () => ...`) so partial reloads skip their DB queries completely.
  - Strictly avoid N+1 queries (use `with()` eager loading) and wrap static UI bars/headers in `React.memo` to prevent unnecessary re-renders.

### Phase 2 — SQL Schema & Cross-Module Relationship Scan (`pms_badar` ↔ `pms_revemp`)
- Query and compare `pms_badar` vs `pms_revemp` table schemas, column types, enums (`'yes'/'no'` vs `boolean`), foreign keys, JSON columns, and row counts before writing queries.
- Map **all cross-module integrations** (e.g., `Users ↔ Employees ↔ Departments/Designations ↔ Roles/PermissionScopes ↔ Reporting Managers ↔ Shifts/Rosters ↔ Holidays ↔ Leaves/Quotas ↔ Attendance ↔ Dashboard/Reports`).
- **Timezone & Data Hygiene**:
  - `pms_badar` stores punch/audit timestamps in `UTC` while company operations run in **`Asia/Karachi` (`PKT`, `UTC+5`)**. Always convert UTC ↔ `Asia/Karachi` accurately.
  - Sanitize legacy invalid dates (`0000-00-00`, `2018-00-00`) in sync commands (`app/Console/Commands/SyncBadarexpo*.php`).
  - Write SQL compatible with both **MySQL strict `ONLY_FULL_GROUP_BY`** and **SQLite** (used by PHPUnit tests).

### Phase 3 — Scoped RBAC & Centralized Settings Alignment
- Verify all module permissions in `permission_modules` and `permissions` (both standard 4 CRUD scopes: `all`, `added`, `owned`, `both`, `none`, and custom `More` sub-permissions).
- Enforce permissions at **three layers**:
  1. **Route Layer**: Register every route name in `App\Http\Middleware\EnforceModulePermissions::ROUTE_PERMISSIONS`.
  2. **Record / Query Layer**: Filter queries and guard mutations (`store`, `update`, `destroy`, `approve`, `export`, `bulk`) by exact scope (`all | added | owned | both | none`) + Reporting Manager (`reporting_manager_id`) rules where applicable.
  3. **UI Layer**: Pass explicit `can` flags to Inertia and hide/disable unauthorized buttons, tabs, drawers, and sidebar items (`resources/js/config/navigation.ts`).
- Check whether module behavior is controlled by **Settings** (`attendance_settings`, `leave_settings`, `leave_types`, etc.) and wire configurations cleanly through `/settings`.

### Phase 4 — Clean Modular Implementation (Strict Architecture Rules Below)
- Build in `Pms-Revemp` following the strict backend and frontend decomposition rules in Sections 3 & 4.

### Phase 5 — Automated Verification & Production Asset Build
- Write/run PHPUnit Feature tests (`tests/Feature/*Test.php`) covering happy paths, edge cases, cross-module effects, and RBAC `403` / `owned` scope boundaries.
- Run `npm run build` and verify **0 TypeScript / Vite compilation errors** (port `8001` serves compiled `public/build` assets).
- Record changes in `PROJECT_MEMORY.md`.

---

## 3. Strict Backend Architecture Rules (Laravel 13 Modular Monolith)

**NO Fat Controllers. NO God Classes. NO Inline Spaghetti.**

### 3.1 Required Directory Structure per Module
Every domain module MUST live inside `app/Modules/<Domain>/<Module>/` with clear single-responsibility files:

```text
app/Modules/<Domain>/<Module>/
├── Http/
│   ├── Controllers/          # Thin HTTP controllers ONLY (target <= 250-300 lines per controller)
│   ├── Requests/             # FormRequest classes for validation & authorization
│   └── Resources/            # Response/presenter transformers for Inertia/JSON payloads (when needed)
├── Models/                   # Eloquent models (fillable, casts, relations, query scopes only)
├── Services/                 # Business logic, calculations, workflows, imports/exports, audit logging
├── Policies/                 # Authorization & PermissionScope record guards (when applicable)
└── routes.php                # Module-specific route definitions loaded by routes/web.php
```

### 3.2 Controller & Service Discipline
1. **One Controller = One Resource Responsibility**:
   - Never dump sub-resources into a single 900+ line controller.
   - Split sub-resources into dedicated controllers (e.g., `EmployeeController`, `EmployeeDocumentController`, `EmployeeContactController`, `EmployeeQuotaController`, `EmployeePermissionController`; `AttendanceController`, `AttendanceBulkController`, `AttendanceImportExportController`).
2. **FormRequests for Validation**:
   - Place non-trivial validation rules in `Http/Requests/<Action><Resource>Request.php` instead of repeating large `$request->validate([...])` blocks inside controllers.
3. **Services / Actions for Business Logic**:
   - Move calculations (e.g., payable days, late/half-day deductions, multi-day leave balance checks, working-day holiday skipping, CSV parsing/streaming, audit diff computation) into dedicated `Services/` classes so controllers only orchestrate `Request -> Service -> Inertia/Redirect Response`.
4. **Shared Scope Authorization Helper**:
   - Centralize `all / added / owned / both / none` + `reporting_manager_id` checks via `PermissionScope` / Policies rather than copy-pasting raw `if/elseif` chains across controllers.

---

## 4. Strict Frontend Architecture Rules (React 19 + Inertia + TypeScript + Tailwind v4)

**NO 1,000+ Line `Index.tsx` God Files. NO Hardcoded Light-Only Colors. NO Raw Unstyled HTML Controls.**

### 4.1 Required Directory Structure per Page Module
Keep `Index.tsx` lean (**target `<= 250–350` lines**) as a clean page orchestrator, and split UI sections into co-located sub-files:

```text
resources/js/Pages/<Domain>/<Module>/
├── Index.tsx                 # Page shell, Inertia Head/PageHeader, tab switching & state wiring
├── types.ts                  # Strict TypeScript interfaces for props, rows, filters & forms (NO `any`)
└── components/               # Focused sub-components (<= 250-300 lines each)
    ├── <Module>KpiStrip.tsx
    ├── <Module>FilterBar.tsx
    ├── <Module>Table.tsx
    ├── <Module>FormDrawer.tsx
    └── <Module>DetailDrawer.tsx
```

### 4.2 UI, Theme & Component Reuse Standards
1. **Reuse Existing ERP & Shadcn Primitives First**:
   - Always check `resources/js/components/erp/*` (`PageHeader`, `KpiStrip`, `ActionDrawer`, `ConfirmDialog`, `EmptyState`, `TablePagination`, `PageSkeleton`, `PermissionMatrixTable`, `EmployeeLeaveQuotasPanel`) and `resources/js/components/ui/*` (`Button`, `Badge`, `Card`, `Checkbox`, `Switch`, `Combobox`, `DatePicker`, `DateRangePicker`, `TimePicker`, `DataTable`, `KanbanBoard`, `InteractiveCalendar`, `MultiSelect`, `RichTextEditor`, `Select`, `Tabs`, `Avatar`, `DropdownMenu`, `Dialog`, `Tooltip`) before creating new primitives.
2. **Dark & Light Theme Token Compliance**:
   - Use semantic CSS tokens (`bg-background`, `bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `border-border`, `text-primary`) — **NEVER hardcode `bg-white`, `border-slate-200`, or `text-slate-900`** which break Dark Mode.
   - Never use raw native `<select>` elements; use `<Select>` or searchable `<Combobox>`.
3. **Accessibility, Tables & Responsiveness**:
   - Use `tabular-nums` for dates, times, counts, quotas, and currency columns.
   - Wrap wide tables/matrices in keyboard-focusable `tabIndex={0}` `role="region"` containers with `<caption className="sr-only">`, semantic `<th scope="col">`, sticky headers where appropriate, and `<button type="button">` inside sortable headers (`aria-sort` on active `<th>` only).
   - Keep `TabsList` horizontally scrollable on narrow viewports (`.erp-tablist-scroller`) and ensure drawers (`ActionDrawer`) never clip or overflow horizontally on mobile or desktop.

---

## 5. Git Workflow & Team Collaboration Rules

1. **Sync Before Starting**: Check `git status` and `git fetch origin` so contributor commits on `origin/main` are respected and integrated cleanly without overwriting teammates' work.
2. **Clean, Atomic Commits**: Group commits logically by module or concern (`feat(hr-leaves): ...`, `refactor(hr-attendance): ...`, `fix(rbac): ...`) with clear messages so every contributor immediately understands what changed and why.
3. **Zero Repo Pollution**: Keep temporary inspection scripts out of the repository (use scratch directories outside git), never commit `.env` or debug dumps, and ensure `git diff --check` passes cleanly before committing.

## Zero-Gap & Production Parity Rules
1. **Settings & Config Enforcement (No Dead Toggles)**: Koi bhi setting UI mein tab tak mat dikhao jab tak uska backend controller, service, ya cron mein live enforcement wire na ho (e.g. `week_start_from`, `early_clock_in`, report visibility flags, SMTP test mail).
2. **No Fake / Half-Wired UI Controls**: Har button, modal, aur link (`Edit`, `Delete`, `Test`, `View Payload`, `Read-By`, `Unmap`, `Export`) ka backend route aur frontend handler 100% working hona chahiye.
3. **No Hardcoded Limits on Tables**: List, logs, history, aur report tabs mein `limit(50)` ya `limit(200)` use mat karo — hamesha Laravel `->paginate(25)` aur frontend `<PaginationBar />` lagao.
4. **Exact DB Column Mapping & Full Sync**: `pms_badar` se data sync karte waqt pehle actual column names inspect karo (koi `'0'` ya `'SN-1'` dummy fallback mat rakho) aur poora data (`--limit=0`) sync karo.
5. **Module Visibility Registration**: Har naye module ko `ModuleSetting::defaultModules()` aur `module_settings` (`admin`, `employee`, `client`) mein valid non-empty `display_name` ke sath register karo.
6. **No CSV-Only Reports Tab**: Har module ke Reports tab mein filters aur on-screen paginated data table lazmi ho, sirf Export CSV card nahi.
7. **Console Schedules & Inertia Performance**: Har Artisan command ko `routes/console.php` mein schedule karo, controller dropdowns ko `fn () => ...` lazy closures mein rakho, aur har `router.get()` filter/pagination call mein `only: [...]` partial reload lagao.
8. **Module Settings & Detail Controls Parity**: Har module ki settings ko main `/settings` sidebar mein bhi link/tab karo, aur Create/Detail views ke har action button (e.g. Submit-as-Status, Apply Template, CC Users, Send Reminder, Copy Link) ko Old PMS se verify karke implement karo.
