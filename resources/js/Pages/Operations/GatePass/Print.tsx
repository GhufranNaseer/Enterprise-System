import React from 'react';
import { Head } from '@inertiajs/react';
import { GatePassRecord } from './types';

export default function GatePassPrint({ gatePass }: { gatePass: GatePassRecord }) {
    return (
        <div className="p-8 max-w-3xl mx-auto bg-white text-black space-y-6">
            <Head title={`Print ${gatePass.request_number}`} />
            <div className="flex items-center justify-between border-b pb-4">
                <div>
                    <h1 className="text-2xl font-bold">GATE PASS</h1>
                    <p className="text-sm">{gatePass.request_number} • {gatePass.type.toUpperCase()} ({gatePass.return_type})</p>
                </div>
                <button type="button" onClick={() => window.print()} className="px-3 py-1.5 border rounded text-xs print:hidden">Print</button>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
                <div><strong>Date:</strong> {gatePass.request_date}</div>
                <div><strong>Requester:</strong> {gatePass.requester?.name || '-'}</div>
                <div><strong>From:</strong> {gatePass.from_location || '-'}</div>
                <div><strong>To:</strong> {gatePass.to_location || '-'}</div>
                <div className="col-span-2"><strong>Purpose:</strong> {gatePass.purpose}</div>
            </div>
            <table className="w-full border-collapse border text-sm">
                <thead>
                    <tr className="bg-gray-100">
                        <th className="border p-2 text-left">Item</th>
                        <th className="border p-2 text-left">Qty</th>
                        <th className="border p-2 text-left">Serial #</th>
                    </tr>
                </thead>
                <tbody>
                    {(gatePass.items ?? []).map((it, idx) => (
                        <tr key={idx}>
                            <td className="border p-2">{it.item_name}</td>
                            <td className="border p-2">{it.quantity} {it.unit}</td>
                            <td className="border p-2">{it.serial_number || '-'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <div className="grid grid-cols-3 gap-8 pt-12 text-xs text-center">
                <div className="border-t pt-2">HOD Signature</div>
                <div className="border-t pt-2">Store Signature</div>
                <div className="border-t pt-2">Security Signature</div>
            </div>
        </div>
    );
}
