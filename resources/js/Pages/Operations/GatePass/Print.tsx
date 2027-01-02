import { Head, usePage } from '@inertiajs/react';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SharedProps } from '@/types';
import type { GatePassRequestRow } from './types';

interface Props {
    gatePass: GatePassRequestRow;
}

export default function GatePassPrint({ gatePass }: Props) {
    const { company } = usePage<SharedProps>().props;
    const companyName = company?.company_name || 'Badar Expo Solutions';

    return (
        <div className="min-h-screen bg-muted/30 p-6 print:bg-white print:p-0">
            <Head title={`Print ${gatePass.request_number}`} />

            <div className="mx-auto mb-4 flex max-w-3xl justify-center print:hidden">
                <Button size="sm" onClick={() => window.print()}>
                    <Printer className="mr-1.5 h-4 w-4" />
                    Print Now
                </Button>
            </div>

            <div className="mx-auto max-w-3xl rounded-lg border bg-white p-8 text-slate-900 shadow-sm print:border-0 print:p-4 print:shadow-none">
                {/* Header */}
                <div className="flex items-start justify-between border-b-2 border-slate-800 pb-4">
                    <div className="space-y-1">
                        {company?.logo_url && (
                            <img src={company.logo_url} alt={companyName} className="mb-2 h-10 w-auto object-contain" />
                        )}
                        <h1 className="text-lg font-bold tracking-tight">{companyName}</h1>
                        {company?.company_email && (
                            <p className="text-xs text-slate-600">Email: {company.company_email}</p>
                        )}
                        {company?.company_phone && (
                            <p className="text-xs text-slate-600">Phone: {company.company_phone}</p>
                        )}
                    </div>
                    <div className="text-right">
                        <h2 className="text-xl font-bold uppercase tracking-wide">
                            GATE PASS ({gatePass.type.toUpperCase()})
                        </h2>
                        <p className="mt-1 text-sm font-semibold">Number: {gatePass.request_number}</p>
                        <p className="text-xs text-slate-600">Date: {gatePass.request_date}</p>
                    </div>
                </div>

                {/* Requester Information */}
                <div className="mt-5">
                    <div className="border-l-4 border-slate-800 bg-slate-100 px-3 py-1.5 text-xs font-bold uppercase tracking-wider">
                        Requester Information
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1.5 px-1 text-xs">
                        <div className="flex justify-between border-b border-slate-100 py-1">
                            <span className="font-semibold text-slate-600">Gate Pass Creator:</span>
                            <span>{gatePass.requester?.name ?? '—'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-100 py-1">
                            <span className="font-semibold text-slate-600">Department:</span>
                            <span>{gatePass.department?.name ?? '—'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-100 py-1">
                            <span className="font-semibold text-slate-600">Email:</span>
                            <span>{gatePass.requester?.email ?? '—'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-100 py-1">
                            <span className="font-semibold text-slate-600">Status:</span>
                            <span className="uppercase">{gatePass.status.replaceAll('_', ' ')}</span>
                        </div>
                    </div>
                </div>

                {/* Movement Details */}
                <div className="mt-5">
                    <div className="border-l-4 border-slate-800 bg-slate-100 px-3 py-1.5 text-xs font-bold uppercase tracking-wider">
                        Movement Details
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1.5 px-1 text-xs">
                        <div className="flex justify-between border-b border-slate-100 py-1">
                            <span className="font-semibold text-slate-600">From Location:</span>
                            <span>{gatePass.from_location || '—'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-100 py-1">
                            <span className="font-semibold text-slate-600">To Location:</span>
                            <span>{gatePass.to_location || '—'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-100 py-1">
                            <span className="font-semibold text-slate-600">Return Type:</span>
                            <span className="capitalize">{gatePass.return_type}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-100 py-1">
                            <span className="font-semibold text-slate-600">Exp. Return Date:</span>
                            <span>{gatePass.expected_return_date || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-100 py-1">
                            <span className="font-semibold text-slate-600">Vehicle No:</span>
                            <span>{gatePass.vehicle_number || '—'}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-100 py-1">
                            <span className="font-semibold text-slate-600">Driver Name:</span>
                            <span>{gatePass.driver_name || '—'}</span>
                        </div>
                    </div>
                    <div className="mt-2 px-1 text-xs">
                        <span className="font-semibold text-slate-600">Purpose: </span>
                        <span>{gatePass.purpose}</span>
                    </div>
                </div>

                {/* Item List */}
                <div className="mt-5">
                    <div className="border-l-4 border-slate-800 bg-slate-100 px-3 py-1.5 text-xs font-bold uppercase tracking-wider">
                        Item List
                    </div>
                    <table className="mt-2 w-full border-collapse text-xs">
                        <thead>
                            <tr className="bg-slate-100 text-left">
                                <th className="border border-slate-300 px-2.5 py-1.5">#</th>
                                <th className="border border-slate-300 px-2.5 py-1.5">Item Description</th>
                                <th className="border border-slate-300 px-2.5 py-1.5">Quantity</th>
                                <th className="border border-slate-300 px-2.5 py-1.5">Serial / Asset Tag</th>
                                <th className="border border-slate-300 px-2.5 py-1.5">Condition</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(gatePass.items ?? []).map((item, idx) => (
                                <tr key={item.id}>
                                    <td className="border border-slate-300 px-2.5 py-1.5">{idx + 1}</td>
                                    <td className="border border-slate-300 px-2.5 py-1.5 font-medium">{item.item_name}</td>
                                    <td className="border border-slate-300 px-2.5 py-1.5">
                                        {item.quantity} {item.unit || ''}
                                    </td>
                                    <td className="border border-slate-300 px-2.5 py-1.5">
                                        {item.serial_number || item.asset_tag || '—'}
                                    </td>
                                    <td className="border border-slate-300 px-2.5 py-1.5">{item.condition || 'Good'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Signatures */}
                <div className="mt-14 grid grid-cols-4 gap-4 text-center text-[11px]">
                    <div className="border-t border-slate-500 pt-2">
                        <p className="font-semibold">Requester Signature</p>
                        <p className="mt-1 text-slate-500">({gatePass.requester?.name ?? '—'})</p>
                    </div>
                    <div className="border-t border-slate-500 pt-2">
                        <p className="font-semibold">HOD Approved By</p>
                        <p className="mt-1 text-slate-500">(______________)</p>
                    </div>
                    <div className="border-t border-slate-500 pt-2">
                        <p className="font-semibold">Store Authorized By</p>
                        <p className="mt-1 text-slate-500">(______________)</p>
                    </div>
                    <div className="border-t border-slate-500 pt-2">
                        <p className="font-semibold">Security Verified By</p>
                        <p className="mt-1 text-slate-500">(______________)</p>
                    </div>
                </div>

                <p className="mt-8 text-center text-[10px] text-slate-400">
                    This is a computer-generated gate pass.
                </p>
            </div>
        </div>
    );
}
