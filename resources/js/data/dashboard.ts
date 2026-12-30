import type { DemoMetric } from '@/types';

export const DASHBOARD_KPIS: DemoMetric[] = [
    { label: 'Active Work Orders', value: '38', change: '+6 this week', tone: 'info' },
    { label: 'Pending Approvals', value: '14', change: '4 urgent', tone: 'warning' },
    { label: 'Active Staff Today', value: '186', change: '94% checked in', tone: 'success' },
    { label: 'Open Invoices', value: 'PKR 4.82M', change: '9 awaiting', tone: 'neutral' },
];

export const REVENUE_TREND_DATA = [
    { month: 'Jul', orders: 24, invoiced: 3.1 },
    { month: 'Aug', orders: 29, invoiced: 3.8 },
    { month: 'Sep', orders: 27, invoiced: 3.5 },
    { month: 'Oct', orders: 34, invoiced: 4.4 },
    { month: 'Nov', orders: 31, invoiced: 4.1 },
    { month: 'Dec', orders: 38, invoiced: 4.8 },
];

export const WORK_ORDER_DISTRIBUTION = [
    { stage: 'Draft', count: 6 },
    { stage: 'Pending', count: 9 },
    { stage: 'In Fabrication', count: 14 },
    { stage: 'On Site', count: 5 },
    { stage: 'Completed', count: 4 },
];

export const PENDING_APPROVALS = [
    {
        id: 'ap1',
        code: 'LV-1094',
        title: 'Annual Leave — Bilal Ahmed (3 days)',
        module: 'Leaves',
        requestedBy: 'Bilal Ahmed',
        time: '18m ago',
        variant: 'warning' as const,
        href: '/leaves',
    },
    {
        id: 'ap2',
        code: 'WO-2041',
        title: 'Expo Pavilion Rigging Scope Revision',
        module: 'Work Orders',
        requestedBy: 'Sana Tariq',
        time: '1h ago',
        variant: 'danger' as const,
        href: '/work-orders',
    },
    {
        id: 'ap3',
        code: 'PR-0512',
        title: 'Aluminum Truss Sections — Karachi Warehouse',
        module: 'Purchase Requests',
        requestedBy: 'Kamran Malik',
        time: '2h ago',
        variant: 'info' as const,
        href: '/purchase-requests',
    },
    {
        id: 'ap4',
        code: 'PO-0891',
        title: 'LED Wall Rental Vendor PO — Ideas 2027',
        module: 'Purchase Orders',
        requestedBy: 'Hira Siddiqui',
        time: '4h ago',
        variant: 'warning' as const,
        href: '/purchase-orders',
    },
];

export const RECENT_ACTIVITIES = [
    { id: 'ac1', actor: 'Zainab Raza', action: 'moved task', target: 'Pavilion B Electrical Plan', time: '12m ago' },
    { id: 'ac2', actor: 'Usman Farooq', action: 'submitted', target: 'Daily Site Report — Hall 3', time: '42m ago' },
    { id: 'ac3', actor: 'Amina Qureshi', action: 'issued draft', target: 'Invoice INV-2026-441', time: '1h ago' },
    { id: 'ac4', actor: 'Faisal Nadeem', action: 'received stock', target: 'GRN-118 · KHI Central', time: '3h ago' },
    { id: 'ac5', actor: 'Hamza Sheikh', action: 'updated lead', target: 'Al-Noor Pharma Booth 2027', time: '5h ago' },
];

export const UPCOMING_EVENTS = [
    { id: 'ev1', name: 'Pak Pharma Expo 2027', date: '08 Jan 2027', venue: 'Karachi Expo Centre', halls: 'Halls 1–3', status: 'Prep' },
    { id: 'ev2', name: 'Build Asia Conference', date: '22 Jan 2027', venue: 'Lahore Expo Centre', halls: 'Hall 2', status: 'Confirmed' },
    { id: 'ev3', name: 'TechConnect Summit', date: '04 Feb 2027', venue: 'Islamabad Convention', halls: 'Main Arena', status: 'Planning' },
];

export const RECENT_WORK_ORDERS = [
    { code: 'WO-2041', client: 'Al-Noor Pharma', event: 'Pak Pharma Expo', owner: 'Sana Tariq', status: 'Urgent Review', variant: 'danger' as const, due: '02 Jan' },
    { code: 'WO-2040', client: 'Indus Motors', event: 'Auto Show 2027', owner: 'Omar Khalid', status: 'In Progress', variant: 'info' as const, due: '05 Jan' },
    { code: 'WO-2039', client: 'Engro Foods', event: 'Retail Summit', owner: 'Nadia Hussain', status: 'Approved', variant: 'success' as const, due: '09 Jan' },
    { code: 'WO-2038', client: 'Jazz Business', event: 'TechConnect', owner: 'Raza Ali', status: 'Pending', variant: 'warning' as const, due: '12 Jan' },
];
