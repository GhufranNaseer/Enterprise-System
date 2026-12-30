# PMS Revamp — Phase 1: ERP Foundation & Complete UI System

**Status:** Phase 1 Complete (UI Foundation Only — Demo Data)  
**Location:** `D:\pms-revamp`  
**Legacy Reference:** `d:\pms.badarexposolutions.com` (read-only, untouched)

---

## 1. Project Structure

```text
D:\pms-revamp
├── app/
│   ├── Http/Middleware/HandleInertiaRequests.php   # Shared Inertia props (demo auth, flash, app metadata)
│   └── Modules/                                    # Modular monolith domain skeleton
│       ├── Core/
│       ├── HR/{Employees,Attendance,Leaves}/
│       ├── Projects/
│       ├── Tasks/
│       ├── WorkOrders/
│       ├── Inventory/
│       ├── Procurement/
│       ├── CRM/
│       ├── Finance/
│       └── Settings/
├── docs/
│   └── PHASE_1_UI_FOUNDATION.md
├── resources/
│   ├── css/app.css                                 # Tailwind v4 + Light/Dark design tokens
│   ├── js/
│   │   ├── app.tsx                                 # Inertia 3 React entry + Sonner + TooltipProvider
│   │   ├── components/
│   │   │   ├── erp/                                # Standardized ERP UI patterns
│   │   │   │   ├── ActionDrawer.tsx
│   │   │   │   ├── CommandPalette.tsx
│   │   │   │   ├── ConfirmDialog.tsx
│   │   │   │   ├── EmptyState.tsx
│   │   │   │   ├── KpiStrip.tsx
│   │   │   │   └── PageHeader.tsx
│   │   │   └── ui/                                 # Reusable shadcn/ui + Radix UI primitives
│   │   │       ├── avatar.tsx
│   │   │       ├── badge.tsx
│   │   │       ├── button.tsx
│   │   │       ├── card.tsx
│   │   │       ├── checkbox.tsx
│   │   │       ├── combobox.tsx
│   │   │       ├── date-picker.tsx
│   │   │       ├── dialog.tsx                      # Modal + Slide-Over Sheet
│   │   │       ├── dropdown-menu.tsx
│   │   │       ├── file-upload.tsx
│   │   │       ├── input.tsx
│   │   │       ├── label.tsx
│   │   │       ├── popover.tsx
│   │   │       ├── select.tsx
│   │   │       ├── separator.tsx
│   │   │       ├── tabs.tsx
│   │   │       ├── textarea.tsx
│   │   │       └── tooltip.tsx
│   │   ├── config/navigation.ts                    # Grouped sidebar & command palette routes
│   │   ├── data/
│   │   │   ├── dashboard.ts                        # Demo KPIs, charts, queues, activity
│   │   │   └── modules.ts                          # Demo records & schemas for all 26 modules
│   │   ├── Layouts/AppLayout.tsx                   # Collapsible sidebar, top bar, mobile drawer
│   │   ├── lib/utils.ts                            # `cn()` helper
│   │   ├── Pages/
│   │   │   ├── Dashboard/Index.tsx                 # Executive ERP Dashboard
│   │   │   └── Modules/ModulePage.tsx              # Adaptive module view + drawers/dialogs
│   │   └── types/index.ts                          # Strict TypeScript interfaces
│   └── views/app.blade.php                         # Inertia root template + anti-flash theme init
├── routes/web.php                                  # Dashboard + all 26 module preview routes
├── components.json                                 # shadcn/ui configuration
├── tsconfig.json                                   # Strict TS config (`@/*` alias)
└── vite.config.js                                  # Vite 7 + React + Tailwind v4 + Laravel plugin
```

---

## 2. Installed Dependencies

### Backend (Composer)
- `laravel/framework` `v13.50.0` (PHP `8.3.28`)
- `inertiajs/inertia-laravel` `^3.8` (`v3.8.0`)
- `spatie/laravel-permission` `^8.6` (`v8.6.7`)

### Frontend (npm)
- `react`, `react-dom`, `@inertiajs/react`
- `typescript`, `@types/react`, `@types/react-dom`, `@vitejs/plugin-react@^5.0.0`
- `tailwindcss` `^4.0.0`, `@tailwindcss/vite`
- `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`
- `cmdk`, `sonner`, `recharts`, `@tanstack/react-table`, `date-fns`, `react-day-picker`
- Radix UI: `dialog`, `dropdown-menu`, `popover`, `select`, `tabs`, `tooltip`, `slot`, `separator`, `checkbox`, `switch`, `avatar`, `scroll-area`

---

## 3. Design Tokens

Defined in `resources/css/app.css` with Light and Dark CSS variables:
- **Neutral base:** Zinc surfaces (`#f8f9fb` light canvas / `#09090b` dark canvas)
- **Cards & Popovers:** Crisp hairline borders (`#e4e4e7` light / `#27272a` dark)
- **Brand accent:** Enterprise Blue (`#1d4ed8` light / `#3b82f6` dark)
- **Semantic states:** Emerald (`success`), Amber (`warning`), Red (`danger`), Sky (`info`)
- **Typography:** Inter, compact ERP base (`14px` root, `12px–13px` table/control density, `tabular-nums` for KPIs and monetary/date columns)
- **No decorative gradients** on cards or oversized fluffy containers

---

## 4. Layout Architecture

- **Collapsible Desktop Sidebar** (`w-60` expanded / `w-16` icon-rail collapsed), persisted in `localStorage` (`pms-sidebar-collapsed`).
- **Expandable Grouped Navigation** with active state auto-expansion.
- **Mobile Navigation Drawer** (`SheetContent` left side) triggered via top bar hamburger below `lg`.
- **Top Bar:** Global search trigger (`⌘K` / `Ctrl+K`), Demo Data indicator, Light/Dark theme switcher (persisted in `localStorage`), notifications dropdown, and user profile menu.
- **Command Palette (`cmdk`):** Instant jump to any module or theme toggle via keyboard.

---

## 5. Module Navigation (27 Routes)

| Group | Modules | Preferred View Pattern |
|---|---|---|
| Overview | Dashboard | KPI Strip + Charts + Queues |
| CRM | Leads, Clients | Table / Kanban / Cards |
| Human Resources | Employees, Attendance, Leaves, Shifts, Holidays | Table / Matrix / Cards / Calendar |
| Operations | Work Orders, Events | Table / Kanban / Calendar |
| Projects & Work | Projects, Tasks, Timesheets, Daily Reports | Cards / Kanban / Table |
| Sales & Finance | Proposals, Invoices, Credit Notes | Table |
| Inventory | Products, Warehouses, Inventory | Table / Cards |
| Procurement | Procurement, Purchase Requests, Purchase Orders, Vendors | Table |
| System | Reports, Settings, Roles & Permissions | Analytics / Tabbed Settings / Table |

---

## 6. Standardized Interaction Patterns

Implemented in `resources/js/Pages/Modules/ModulePage.tsx` using reusable components:
- **Create / Edit Drawer:** `ActionDrawer` with client-side required-field validation, `Input`, `Textarea`, `Select`, searchable `Combobox`, `DatePicker`, and `FileUpload`.
- **View Details Drawer:** Read-only key/value card with quick transition to Edit.
- **Approve / Reject / Delete Dialogs:** `ConfirmDialog` with optional rejection reason input and toast feedback.
- **Loading / Empty States:** Toggleable skeleton loader preview and clear-filter empty state.
- **Responsive Mobile Data View:** Desktop tables automatically render as clean stacked mobile cards below `md`.

---

## 7. Demo Data Strategy & Phase 1 Restrictions

- All data lives strictly in `resources/js/data/dashboard.ts` and `resources/js/data/modules.ts`.
- All forms, approvals, rejections, and deletions display explicit demo toast notifications—**zero business calculations, quota rules, approval hierarchies, stock deductions, or DB mutations** are executed.

---

## 8. Remaining Work (Phase 2+)

1. Configure MySQL 8 & Redis in `.env` and test connectivity.
2. Implement real authentication, session handling, and Spatie roles/permissions.
3. Add Pest, Larastan/PHPStan, and ESLint configuration and CI checks.
4. Study legacy Worksuite business rules before rebuilding **Employees** and **Leaves** (first vertical slice pilot).
5. Design controlled legacy-to-new MySQL data migration strategy.
