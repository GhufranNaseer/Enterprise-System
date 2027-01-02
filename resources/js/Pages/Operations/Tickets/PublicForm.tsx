import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

interface CustomField {
    id: number;
    field_display_name: string;
    field_name: string;
    field_type: string;
    required: boolean;
}

export default function PublicTicketForm({ fields }: { fields: CustomField[] }) {
    const [subject, setSubject] = useState('');
    const [description, setDescription] = useState('');
    const [submitted, setSubmitted] = useState(false);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        router.post('/ticket-form', { subject, description }, {
            onSuccess: () => { setSubmitted(true); setSubject(''); setDescription(''); },
        });
    };

    return (
        <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
            <Head title="Submit Support Ticket" />
            <Card className="w-full max-w-lg">
                <CardHeader><CardTitle className="text-lg">Submit a Support Ticket</CardTitle></CardHeader>
                <CardContent>
                    {submitted ? (
                        <div className="text-sm text-emerald-600 font-medium">Thank you! Your ticket has been submitted.</div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-3">
                            <Input placeholder="Subject *" value={subject} onChange={(e) => setSubject(e.target.value)} required />
                            <Textarea placeholder="Describe your issue *" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} required />
                            {fields.map((f) => (
                                <div key={f.id}>
                                    <label className="text-xs text-muted-foreground">{f.field_display_name}{f.required ? ' *' : ''}</label>
                                    <Input name={f.field_name} required={f.required} />
                                </div>
                            ))}
                            <Button type="submit" className="w-full">Submit Ticket</Button>
                        </form>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
