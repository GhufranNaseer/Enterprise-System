import { useForm } from '@inertiajs/react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { ActionDrawer } from '@/components/erp/ActionDrawer';
import { AvatarUpload } from '@/components/ui/avatar-upload';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { EmployeeRow } from '../types';

const DEFAULT_COUNTRY_ID = '162';

export function EmployeeFormDrawer({
    open,
    onOpenChange,
    editingRow,
    nextEmployeeCode,
    departments,
    designations,
    managers,
    countries,
    roles,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    editingRow: EmployeeRow | null;
    nextEmployeeCode: string;
    departments: Array<{ id: number; name: string }>;
    designations: Array<{ id: number; name: string }>;
    managers: Array<{ id: number; name: string; image_url: string | null; initials: string }>;
    countries: Array<{ id: number; iso: string; nicename: string; phonecode: number }>;
    roles: Array<{ id: number; name: string; display_name?: string | null }>;
}) {
    const pakistan = countries.find((c) => c.nicename.toLowerCase() === 'pakistan');
    const initialCountry = pakistan ?? countries[0];
    const today = new Date().toISOString().slice(0, 10);

    const form = useForm({
        employee_code: nextEmployeeCode,
        name: '',
        email: '',
        password: '',
        designation_id: '',
        department_id: '',
        image: null as File | null,
        country_id: initialCountry ? String(initialCountry.id) : DEFAULT_COUNTRY_ID,
        country_phonecode: initialCountry ? String(initialCountry.phonecode) : '92',
        mobile: '',
        gender: 'male',
        joining_date: today,
        probation_end_date: '',
        notice_period_start_date: '',
        notice_period_end_date: '',
        last_date: '',
        date_of_birth: '',
        reporting_manager_id: '',
        locale: 'en',
        role: 'employee',
        status: 'active',
        address: '',
        about_me: '',
        login_allowed: true,
        email_notifications: true,
        hourly_rate: '',
        slack_username: '',
        skills: '',
        employment_type: '',
        marital_status: 'unmarried',
        extension_no: '',
        cnic_passport: '',
        father_husband_name: '',
    });

    const resetForCreate = () => {
        form.setData({
            employee_code: nextEmployeeCode,
            name: '',
            email: '',
            password: '',
            designation_id: '',
            department_id: '',
            image: null,
            country_id: initialCountry ? String(initialCountry.id) : DEFAULT_COUNTRY_ID,
            country_phonecode: initialCountry ? String(initialCountry.phonecode) : '92',
            mobile: '',
            gender: 'male',
            joining_date: today,
            probation_end_date: '',
            notice_period_start_date: '',
            notice_period_end_date: '',
            last_date: '',
            date_of_birth: '',
            reporting_manager_id: '',
            locale: 'en',
            role: 'employee',
            status: 'active',
            address: '',
            about_me: '',
            login_allowed: true,
            email_notifications: true,
            hourly_rate: '',
            slack_username: '',
            skills: '',
            employment_type: '',
            marital_status: 'unmarried',
            extension_no: '',
            cnic_passport: '',
            father_husband_name: '',
        });
        form.clearErrors();
    };

    useEffect(() => {
        if (!open) return;
        if (editingRow) {
            form.setData({
                employee_code: editingRow.employee_code,
                name: editingRow.name,
                email: editingRow.email,
                password: '',
                designation_id: editingRow.designation_id ? String(editingRow.designation_id) : '',
                department_id: editingRow.department_id ? String(editingRow.department_id) : '',
                image: null,
                country_id: editingRow.country_id ? String(editingRow.country_id) : (initialCountry ? String(initialCountry.id) : ''),
                country_phonecode: editingRow.country_phonecode ? String(editingRow.country_phonecode) : (initialCountry ? String(initialCountry.phonecode) : '92'),
                mobile: editingRow.mobile,
                gender: editingRow.gender || 'male',
                joining_date: editingRow.joining_date || today,
                probation_end_date: editingRow.probation_end_date || '',
                notice_period_start_date: editingRow.notice_period_start_date || '',
                notice_period_end_date: editingRow.notice_period_end_date || '',
                last_date: editingRow.last_date || '',
                date_of_birth: editingRow.date_of_birth || '',
                reporting_manager_id: editingRow.reporting_manager_id ? String(editingRow.reporting_manager_id) : '',
                locale: editingRow.locale || 'en',
                role: editingRow.role || 'employee',
                status: editingRow.status || 'active',
                address: editingRow.address,
                about_me: editingRow.about_me,
                login_allowed: editingRow.login_allowed,
                email_notifications: editingRow.email_notifications,
                hourly_rate: editingRow.hourly_rate,
                slack_username: editingRow.slack_username,
                skills: editingRow.skills,
                employment_type: editingRow.employment_type,
                marital_status: editingRow.marital_status || 'unmarried',
                extension_no: editingRow.extension_no,
                cnic_passport: editingRow.cnic_passport,
                father_husband_name: editingRow.father_husband_name,
            });
            form.clearErrors();
        } else {
            resetForCreate();
        }
    }, [open, editingRow]);

    const handleErrors = (errs: Record<string, string>) => {
        const list = Object.values(errs);
        if (list.length > 0) {
            toast.error(list.length === 1 ? list[0] : `Please fix ${list.length} validation errors before saving.`);
        }
    };

    const submit = (addMore = false) => {
        if (editingRow) {
            form.transform((data) => ({ ...data, _method: 'put' }));
            form.post(`/employees/${editingRow.id}`, {
                forceFormData: true,
                onSuccess: () => {
                    form.transform((data) => data);
                    onOpenChange(false);
                    toast.success('Employee updated successfully.');
                },
                onError: handleErrors,
            });
            return;
        }

        form.transform((data) => data);
        form.post('/employees', {
            forceFormData: true,
            onSuccess: () => {
                toast.success('Employee saved successfully.');
                if (addMore) {
                    resetForCreate();
                } else {
                    onOpenChange(false);
                }
            },
            onError: handleErrors,
        });
    };

    const renderYesNo = (field: 'login_allowed' | 'email_notifications') => (
        <div className="inline-flex rounded-md border border-border bg-muted p-0.5">
            {[true, false].map((val) => (
                <button
                    key={String(val)}
                    type="button"
                    onClick={() => form.setData(field, val)}
                    className={`px-3 py-1 rounded-sm text-xs font-medium cursor-pointer transition-colors ${
                        form.data[field] === val ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                    }`}
                >
                    {val ? 'Yes' : 'No'}
                </button>
            ))}
        </div>
    );

    return (
        <ActionDrawer
            open={open}
            onOpenChange={onOpenChange}
            size="xl"
            title={editingRow ? `Edit Employee — ${editingRow.name}` : 'Add Employee'}
            description="Account details, organizational hierarchy, probation/notice lifecycle dates, and employment records."
            footer={
                <>
                    <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <div className="flex items-center gap-2">
                        {!editingRow && (
                            <Button type="button" variant="outline" disabled={form.processing} onClick={() => submit(true)}>
                                Save &amp; Add More
                            </Button>
                        )}
                        <Button type="button" disabled={form.processing} onClick={() => submit(false)}>
                            {form.processing ? 'Saving...' : 'Save'}
                        </Button>
                    </div>
                </>
            }
        >
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    submit(false);
                }}
                className="space-y-5"
            >
                <section className="rounded-md border border-border bg-card p-4 space-y-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border pb-2">
                        Account &amp; Role Assignment
                    </h3>

                    <div className="space-y-1.5">
                        <Label>Profile Picture</Label>
                        <AvatarUpload
                            file={form.data.image}
                            existingUrl={editingRow?.image_url ?? null}
                            name={form.data.name}
                            invalid={Boolean(form.errors.image)}
                            onChange={(file) => form.setData('image', file)}
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <div className="space-y-1.5">
                            <Label required>Employee ID</Label>
                            <Input value={form.data.employee_code} onChange={(e) => form.setData('employee_code', e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label required>Employee Name</Label>
                            <Input value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} placeholder="Full name" />
                        </div>
                        <div className="space-y-1.5">
                            <Label required>Employee Email</Label>
                            <Input type="email" value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} placeholder="name@badarexpo.com" />
                        </div>
                        <div className="space-y-1.5">
                            <Label required={!editingRow}>Password</Label>
                            <Input
                                type="password"
                                placeholder={editingRow ? 'Leave blank to keep current' : 'Min 8 characters'}
                                value={form.data.password}
                                onChange={(e) => form.setData('password', e.target.value)}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label required>Designation</Label>
                            <Combobox
                                value={form.data.designation_id}
                                onValueChange={(v) => form.setData('designation_id', v)}
                                options={designations.map((d) => ({ value: String(d.id), label: d.name }))}
                                placeholder="Select designation"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label required>Department</Label>
                            <Combobox
                                value={form.data.department_id}
                                onValueChange={(v) => form.setData('department_id', v)}
                                options={departments.map((d) => ({ value: String(d.id), label: d.name }))}
                                placeholder="Select department"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Country</Label>
                            <Combobox
                                value={form.data.country_id}
                                onValueChange={(v) => {
                                    const c = countries.find((x) => String(x.id) === v);
                                    form.setData('country_id', v);
                                    if (c) form.setData('country_phonecode', String(c.phonecode));
                                }}
                                options={countries.map((c) => ({ value: String(c.id), label: c.nicename, sublabel: `+${c.phonecode}` }))}
                                placeholder="Select country"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Mobile</Label>
                            <div className="flex gap-1.5">
                                <Input
                                    inputMode="numeric"
                                    className="w-16 font-mono text-center"
                                    value={form.data.country_phonecode}
                                    onChange={(e) => form.setData('country_phonecode', e.target.value.replace(/\D/g, ''))}
                                />
                                <Input
                                    inputMode="numeric"
                                    className="flex-1"
                                    value={form.data.mobile}
                                    onChange={(e) => form.setData('mobile', e.target.value.replace(/\D/g, ''))}
                                />
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <Label>Gender</Label>
                            <Select value={form.data.gender} onValueChange={(v) => form.setData('gender', v)}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="male">Male</SelectItem>
                                    <SelectItem value="female">Female</SelectItem>
                                    <SelectItem value="others">Others</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label>Reporting To</Label>
                            <Combobox
                                value={form.data.reporting_manager_id}
                                onValueChange={(v) => form.setData('reporting_manager_id', v)}
                                options={managers
                                    .filter((m) => !editingRow || m.id !== editingRow.user_id)
                                    .map((m) => ({ value: String(m.id), label: m.name, avatar: m.image_url, initials: m.initials }))}
                                placeholder="Select manager"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>User Role</Label>
                            <Select
                                value={form.data.role}
                                onValueChange={(v) => form.setData('role', v)}
                                disabled={editingRow?.user_id === 1}
                            >
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {roles.map((r) => (
                                        <SelectItem key={r.id} value={r.name}>
                                            {r.display_name || r.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {editingRow?.user_id === 1 && (
                                <p className="text-[11px] text-muted-foreground">
                                    Main Admin role is protected and cannot be changed.
                                </p>
                            )}
                        </div>
                        {editingRow && (
                            <div className="space-y-1.5">
                                <Label>Account Status</Label>
                                <Select value={form.data.status} onValueChange={(v) => form.setData('status', v)}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="active">Active</SelectItem>
                                        <SelectItem value="inactive">Inactive</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                    </div>
                </section>

                {/* SECTION 2: Employment Lifecycle Dates (Wired with Leave Eligibility) */}
                <section className="rounded-md border border-border bg-card p-4 space-y-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border pb-2">
                        Lifecycle, Probation, Notice &amp; Personal Details
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <div className="space-y-1.5">
                            <Label required>Joining Date</Label>
                            <DatePicker value={form.data.joining_date} onStringChange={(d) => form.setData('joining_date', d)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Probation End Date</Label>
                            <DatePicker clearable value={form.data.probation_end_date} onStringChange={(d) => form.setData('probation_end_date', d)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Date of Birth</Label>
                            <DatePicker clearable disableFuture fromYear={1940} value={form.data.date_of_birth} onStringChange={(d) => form.setData('date_of_birth', d)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Notice Period Start</Label>
                            <DatePicker clearable value={form.data.notice_period_start_date} onStringChange={(d) => form.setData('notice_period_start_date', d)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Notice Period End</Label>
                            <DatePicker clearable value={form.data.notice_period_end_date} onStringChange={(d) => form.setData('notice_period_end_date', d)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Exit / Last Working Date</Label>
                            <DatePicker clearable value={form.data.last_date} onStringChange={(d) => form.setData('last_date', d)} />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <div className="space-y-1.5">
                            <Label>Employment Type</Label>
                            <Select value={form.data.employment_type || 'none'} onValueChange={(v) => form.setData('employment_type', v === 'none' ? '' : v)}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">--</SelectItem>
                                    <SelectItem value="full_time">Full Time</SelectItem>
                                    <SelectItem value="part_time">Part Time</SelectItem>
                                    <SelectItem value="trainee">Trainee</SelectItem>
                                    <SelectItem value="internship">Internship</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label>Marital Status</Label>
                            <Select value={form.data.marital_status} onValueChange={(v) => form.setData('marital_status', v)}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="unmarried">Single</SelectItem>
                                    <SelectItem value="married">Married</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label>Extension No</Label>
                            <Input value={form.data.extension_no} onChange={(e) => form.setData('extension_no', e.target.value.replace(/\D/g, ''))} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>CNIC / Passport</Label>
                            <Input value={form.data.cnic_passport} onChange={(e) => form.setData('cnic_passport', e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Father&apos;s / Husband&apos;s Name</Label>
                            <Input value={form.data.father_husband_name} onChange={(e) => form.setData('father_husband_name', e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Skills (comma-separated)</Label>
                            <Input value={form.data.skills} onChange={(e) => form.setData('skills', e.target.value)} />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label>Address</Label>
                            <Textarea value={form.data.address} onChange={(e) => form.setData('address', e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>About</Label>
                            <Textarea value={form.data.about_me} onChange={(e) => form.setData('about_me', e.target.value)} />
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-6 pt-1">
                        <div className="space-y-1">
                            <Label className="block">Login Allowed?</Label>
                            {renderYesNo('login_allowed')}
                        </div>
                        <div className="space-y-1">
                            <Label className="block">Email Notifications?</Label>
                            {renderYesNo('email_notifications')}
                        </div>
                    </div>
                </section>
            </form>
        </ActionDrawer>
    );
}
