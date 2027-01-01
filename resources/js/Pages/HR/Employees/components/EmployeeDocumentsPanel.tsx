import { router, useForm } from '@inertiajs/react';
import { Download, FileText, Pencil, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { EmployeeDocumentItem } from '../types';

export function EmployeeDocumentsPanel({
    employeeId,
    documents,
    canAdd,
    canEdit,
    canDelete,
    compact = false,
    onChanged,
}: {
    employeeId: number;
    documents: EmployeeDocumentItem[];
    canAdd: boolean;
    canEdit: boolean;
    canDelete: boolean;
    compact?: boolean;
    onChanged?: () => void;
}) {
    const [editingDoc, setEditingDoc] = useState<EmployeeDocumentItem | null>(null);
    const uploadForm = useForm<{ name: string; file: File | null }>({ name: '', file: null });
    const editForm = useForm<{ name: string; file: File | null; _method: string }>({
        name: '',
        file: null,
        _method: 'put',
    });

    const openEdit = (doc: EmployeeDocumentItem) => {
        setEditingDoc(doc);
        editForm.setData({ name: doc.name, file: null, _method: 'put' });
    };

    return (
        <div className="space-y-3.5">
            {canAdd && (
                <Card className={compact ? 'p-3' : 'p-4'}>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            uploadForm.post(`/employees/${employeeId}/documents`, {
                                forceFormData: true,
                                preserveScroll: true,
                                onSuccess: () => {
                                    uploadForm.reset();
                                    toast.success('Document uploaded.');
                                    onChanged?.();
                                },
                                onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Upload failed.'),
                            });
                        }}
                        className="flex flex-wrap items-end gap-3"
                    >
                        <div className="space-y-1 flex-1 min-w-[180px]">
                            <Label>Document Title</Label>
                            <Input
                                value={uploadForm.data.name}
                                onChange={(e) => uploadForm.setData('name', e.target.value)}
                                placeholder="e.g. CNIC Copy / Offer Letter"
                            />
                        </div>
                        <div className="space-y-1 flex-1 min-w-[180px]">
                            <Label>File</Label>
                            <Input
                                type="file"
                                onChange={(e) => uploadForm.setData('file', e.target.files?.[0] ?? null)}
                            />
                        </div>
                        <Button
                            type="submit"
                            size="sm"
                            disabled={uploadForm.processing || !uploadForm.data.file || !uploadForm.data.name}
                        >
                            <Upload className="mr-1.5 h-3.5 w-3.5" />
                            Upload
                        </Button>
                    </form>
                </Card>
            )}

            <Card className="divide-y divide-border">
                {documents.length === 0 ? (
                    <p className="p-6 text-center text-xs text-muted-foreground">No documents uploaded.</p>
                ) : (
                    documents.map((d) => (
                        <div key={d.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                                <div className="min-w-0">
                                    <div className="font-medium text-foreground truncate">{d.name}</div>
                                    <div className="text-[11px] text-muted-foreground truncate">
                                        {d.filename} {d.created_at ? `· ${d.created_at}` : ''}
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                                <Button variant="ghost" size="icon-sm" asChild title="Download">
                                    <a href={d.download_url || d.url || `#`}>
                                        <Download className="h-3.5 w-3.5 text-primary" />
                                    </a>
                                </Button>
                                {canEdit && (
                                    <Button type="button" variant="ghost" size="icon-sm" onClick={() => openEdit(d)}>
                                        <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                )}
                                {canDelete && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        className="text-destructive hover:text-destructive"
                                        onClick={() =>
                                            router.delete(`/employees/${employeeId}/documents/${d.id}`, {
                                                preserveScroll: true,
                                                onSuccess: () => {
                                                    toast.success('Document removed.');
                                                    onChanged?.();
                                                },
                                            })
                                        }
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </Card>

            <ActionDrawer
                open={Boolean(editingDoc)}
                onOpenChange={(o) => !o && setEditingDoc(null)}
                size="sm"
                title="Edit Employee Document"
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => setEditingDoc(null)}>
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            disabled={editForm.processing || !editForm.data.name}
                            onClick={() => {
                                if (!editingDoc) return;
                                editForm.post(`/employees/${employeeId}/documents/${editingDoc.id}`, {
                                    forceFormData: true,
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        setEditingDoc(null);
                                        toast.success('Document updated.');
                                        onChanged?.();
                                    },
                                });
                            }}
                        >
                            Save Changes
                        </Button>
                    </>
                }
            >
                <div className="space-y-3.5">
                    <div className="space-y-1.5">
                        <Label required>Document Title</Label>
                        <Input
                            value={editForm.data.name}
                            onChange={(e) => editForm.setData('name', e.target.value)}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Replace File (Optional)</Label>
                        <Input
                            type="file"
                            onChange={(e) => editForm.setData('file', e.target.files?.[0] ?? null)}
                        />
                    </div>
                </div>
            </ActionDrawer>
        </div>
    );
}
