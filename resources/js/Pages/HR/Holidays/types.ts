export interface HolidayRow {
    id: number;
    date: string;
    date_label: string;
    month_label: string;
    month_num: number;
    day: string;
    is_upcoming: boolean;
    occasion: string;
    holiday_type: string;
    can_edit: boolean;
    can_delete: boolean;
}

export interface HolidaysPageProps {
    holidays: HolidayRow[];
    availableYears: number[];
    filters: {
        year: string;
        month: string;
        search: string;
    };
    can: {
        add: boolean;
        edit: boolean;
        delete: boolean;
    };
}
