export interface TicketUser {
    id: number;
    name: string;
    email?: string;
}

export interface TicketFileItem {
    id: number;
    filename: string;
    size?: string | null;
}

export interface TicketReplyItem {
    id: number;
    ticket_id: number;
    user_id?: number | null;
    message: string;
    created_at: string;
    user?: TicketUser | null;
    files?: TicketFileItem[];
}

export interface TicketItem {
    id: number;
    ticket_number: string;
    subject: string;
    status: 'open' | 'pending' | 'resolved' | 'closed';
    priority: 'low' | 'medium' | 'high' | 'urgent';
    user_id?: number | null;
    agent_id?: number | null;
    type_id?: number | null;
    channel_id?: number | null;
    group_id?: number | null;
    replies_count?: number;
    created_at: string;
    requester?: TicketUser | null;
    agent?: TicketUser | null;
    type?: { id: number; type: string } | null;
    channel?: { id: number; channel_name: string } | null;
    group?: { id: number; group_name: string } | null;
    replies?: TicketReplyItem[];
}

export interface TicketOptions {
    employees: TicketUser[];
    types: { id: number; type: string }[];
    channels: { id: number; channel_name: string }[];
    groups: { id: number; group_name: string }[];
    templates?: { id: number; reply_heading: string; reply_text: string }[];
}
