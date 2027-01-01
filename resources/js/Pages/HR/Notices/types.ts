export interface NoticeReadByUser {
    user_id: number;
    name: string;
    image_url: string | null;
    read_at_label: string;
}

export interface NoticeItem {
    id: number;
    heading: string;
    description: string;
    to: 'employee' | 'all';
    department_id: number | null;
    department_name: string;
    author_name: string;
    author_image_url: string | null;
    created_at_label: string;
    views_count: number;
    read_by?: NoticeReadByUser[];
    is_read: boolean;
    can_edit: boolean;
    can_delete: boolean;
}

export interface NoticeDepartmentOption {
    id: number;
    name: string;
}

export interface NoticesPageProps {
    notices: NoticeItem[];
    departments: NoticeDepartmentOption[];
    filters: {
        search: string;
        department_id: string;
    };
    can: {
        add: boolean;
    };
}
