import { useState } from 'react';
import { Head } from '@inertiajs/react';
import { type DateRange } from 'react-day-picker';
import { toast } from 'sonner';
import { AppLayout } from '@/Layouts/AppLayout';
import { PageHeader } from '@/components/erp/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/erp/DataTable';
import { FileLightbox, type PreviewFile } from '@/components/erp/FileLightbox';
import { InteractiveCalendar } from '@/components/erp/InteractiveCalendar';
import { KanbanBoard, type KanbanItem } from '@/components/erp/KanbanBoard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import { Label } from '@/components/ui/label';
import { MultiSelect } from '@/components/ui/multi-select';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { TagInput } from '@/components/ui/tag-input';
import { TimePicker } from '@/components/ui/time-picker';

const SAMPLE_USERS = [
    { value: '1', label: 'Sana Tariq', sublabel: 'Operations Lead' },
    { value: '2', label: 'Bilal Ahmed', sublabel: 'Designer' },
    { value: '3', label: 'Zainab Raza', sublabel: 'Engineer' },
    { value: '4', label: 'Kamran Malik', sublabel: 'Procurement' },
];

interface SampleRow {
    id: number;
    code: string;
    title: string;
    owner: string;
    status: string;
}

const SAMPLE_ROWS: SampleRow[] = [
    { id: 1, code: 'TSK-101', title: 'Finalize Hall 2 Rigging Plan', owner: 'Sana Tariq', status: 'In Progress' },
    { id: 2, code: 'TSK-102', title: 'Approve Booth Artwork Proofs', owner: 'Bilal Ahmed', status: 'Review' },
    { id: 3, code: 'TSK-103', title: 'Verify Vendor Insurance Docs', owner: 'Kamran Malik', status: 'Done' },
];

const TABLE_COLUMNS: DataTableColumn<SampleRow>[] = [
    { id: 'code', accessorKey: 'code', header: 'Code' },
    { id: 'title', accessorKey: 'title', header: 'Title' },
    { id: 'owner', accessorKey: 'owner', header: 'Owner' },
    {
        id: 'status',
        accessorKey: 'status',
        header: 'Status',
        cell: (row) => <Badge variant="secondary">{row.status}</Badge>,
    },
];

export default function ComponentsShowcase() {
    const [selectedUsers, setSelectedUsers] = useState<string[]>(['1', '3']);
    const [tags, setTags] = useState<string[]>(['urgent', 'karachi']);
    const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
    const [time, setTime] = useState('09:30');
    const [editorHtml, setEditorHtml] = useState('<p>Try pasting an Excel table or clicking <strong>Table</strong> / <strong>Mention</strong> above.</p>');
    const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
    const [kanbanItems, setKanbanItems] = useState<KanbanItem[]>([
        { id: 'k1', code: 'TSK-101', title: 'Finalize Hall 2 Plan', columnId: 'todo', assignee: 'Sana Tariq', due: '02 Jan' },
        { id: 'k2', code: 'TSK-102', title: 'LED Calibration', columnId: 'progress', assignee: 'Zainab Raza', due: '04 Jan' },
        { id: 'k3', code: 'TSK-103', title: 'Safety Checklist', columnId: 'done', assignee: 'Bilal Ahmed', due: '30 Dec' },
    ]);

    return (
        <AppLayout>
            <Head title="Component Library" />
            <PageHeader
                title="UI Component Library"
                description="Interactive testbed for all reusable enterprise ERP components before main codebase migration."
                breadcrumbs={[{ label: 'Home', href: '/dashboard' }, { label: 'System' }, { label: 'Components' }]}
            />

            <div className="space-y-5">
                {/* Selectors & Pickers */}
                <Card>
                    <CardHeader>
                        <CardTitle>Form Selectors & Pickers</CardTitle>
                        <CardDescription>MultiSelect, TagInput, DateRangePicker, TimePicker, and FileLightbox.</CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <Label>Multi-Select (CC Users / Assignees)</Label>
                            <MultiSelect options={SAMPLE_USERS} value={selectedUsers} onChange={setSelectedUsers} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Tag Input</Label>
                            <TagInput value={tags} onChange={setTags} suggestions={['urgent', 'lahore', 'islamabad', 'expo', 'rigging']} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Date Range Picker (Dual Calendar + Presets)</Label>
                            <DateRangePicker value={dateRange} onChange={setDateRange} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Time Picker</Label>
                            <TimePicker value={time} onChange={setTime} />
                        </div>
                        <div className="md:col-span-2 flex flex-wrap gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setPreviewFile({ name: 'sample-image.svg', url: 'https://placehold.co/800x480/png?text=Attachment+Preview', mime: 'image/png', size: '124 KB' })}
                            >
                                Preview Image Lightbox
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setPreviewFile({ name: 'contract.docx', url: '#', size: '240 KB' })}
                            >
                                Preview Fallback File
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                {/* Rich Text Editor */}
                <Card>
                    <CardHeader>
                        <CardTitle>Rich Text Editor (TipTap + Native Tables + Mentions)</CardTitle>
                        <CardDescription>Supports pasting tables directly from Excel / Google Sheets / Word.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <RichTextEditor
                            value={editorHtml}
                            onChange={setEditorHtml}
                            mentionUsers={SAMPLE_USERS.map((u) => ({ id: u.value, name: u.label }))}
                            onMention={(u) => toast.info(`Mentioned @${u.name}`)}
                        />
                    </CardContent>
                </Card>

                {/* TanStack DataTable */}
                <Card>
                    <CardHeader>
                        <CardTitle>TanStack DataTable (Sort, Column Toggle, Bulk Select)</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <DataTable
                            data={SAMPLE_ROWS}
                            columns={TABLE_COLUMNS}
                            bulkActions={(rows, clear) => (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        toast.success(`Bulk action triggered on ${rows.length} rows.`);
                                        clear();
                                    }}
                                >
                                    Mark Reviewed
                                </Button>
                            )}
                        />
                    </CardContent>
                </Card>

                {/* Drag & Drop Kanban */}
                <Card>
                    <CardHeader>
                        <CardTitle>Drag-and-Drop Kanban Board</CardTitle>
                        <CardDescription>Drag cards between columns to test live state transitions.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <KanbanBoard
                            columns={[
                                { id: 'todo', title: 'To Do', color: '#64748b' },
                                { id: 'progress', title: 'In Progress', color: '#2563eb' },
                                { id: 'done', title: 'Done', color: '#059669' },
                            ]}
                            items={kanbanItems}
                            onMove={(itemId, targetCol) => {
                                setKanbanItems((prev) =>
                                    prev.map((it) => (it.id === itemId ? { ...it, columnId: targetCol } : it)),
                                );
                                toast.success(`Moved card to ${targetCol}`);
                            }}
                        />
                    </CardContent>
                </Card>

                {/* Interactive Calendar */}
                <InteractiveCalendar
                    events={[
                        { id: 'e1', title: 'Pak Pharma Prep', date: new Date().toISOString().slice(0, 10), color: '#2563eb' },
                        { id: 'e2', title: 'Site Inspection', date: new Date().toISOString().slice(0, 10), color: '#059669' },
                    ]}
                    onEventClick={(ev) => toast.info(ev.title)}
                />
            </div>

            <FileLightbox file={previewFile} onClose={() => setPreviewFile(null)} />
        </AppLayout>
    );
}
