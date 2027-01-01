import { useForm } from '@inertiajs/react';
import { Download, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function EmployeeImportDrawer({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const form = useForm<{ file: File | null }>({ file: null });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.data.file) return;
        form.post('/employees/import', {
            forceFormData: true,
            onSuccess: () => {
                form.reset();
                onOpenChange(false);
                toast.success('Employees imported successfully.');
            },
            onError: (errs) => toast.error(Object.values(errs)[0] ?? 'Failed to import employees CSV.'),
        });
    };

    return (
        <ActionDrawer
            open={open}
            onOpenChange={onOpenChange}
            size="sm"
            title="Import Employees (CSV)"
            description="Bulk create employees with automatic Department/Designation resolution and default Leave Quotas."
            footer={
                <>
                    <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <Button type="submit" form="emp-import-form" disabled={form.processing || !form.data.file}>
                        <Upload className="mr-1.5 h-3.5 w-3.5" />
                        {form.processing ? 'Importing...' : 'Import CSV'}
                    </Button>
                </>
            }
        >
            <form id="emp-import-form" onSubmit={submit} className="space-y-4">
                <Card className="p-3.5 space-y-2 bg-muted/30">
                    <div className="text-xs font-semibold text-foreground">CSV Template Format</div>
                    <p className="text-[11px] text-muted-foreground">
                        Columns: <code>employee_code, name, email, mobile, gender, department, designation, joining_date, employment_type, marital_status</code>. Duplicate emails are skipped safely.
                    </p>
                    <Button type="button" variant="outline" size="sm" className="h-7 text-xs" asChild>
                        <a href="/employees/import-template" download>
                            <Download className="mr-1.5 h-3 w-3" />
                            Download Sample CSV Template
                        </a>
                    </Button>
                </Card>

                <div className="space-y-1.5">
                    <Label required>Select CSV File</Label>
                    <Input
                        type="file"
                        accept=".csv,text/csv"
                        onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)}
                    />
                    {form.errors.file && <p className="text-[11px] text-destructive">{form.errors.file}</p>}
                </div>
            </form>
        </ActionDrawer>
    );
}
