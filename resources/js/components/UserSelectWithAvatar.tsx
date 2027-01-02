import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface AvatarUser {
    id: number;
    name: string;
    email?: string;
    image?: string | null;
}

interface Props {
    users: AvatarUser[];
    value: string;
    onValueChange: (v: string) => void;
    placeholder?: string;
    disabled?: boolean;
}

export const UserAvatar: React.FC<{ user?: AvatarUser | null; size?: 'sm' | 'md' }> = ({ user, size = 'sm' }) => {
    const dim = size === 'sm' ? 'h-5 w-5 text-[10px]' : 'h-7 w-7 text-xs';
    const initials = (user?.name || 'U').slice(0, 2).toUpperCase();
    if (user?.image) {
        return <img src={user.image} alt={user.name} className={`${dim} rounded-full object-cover shrink-0`} />;
    }
    return (
        <span className={`${dim} rounded-full bg-primary/15 text-primary font-semibold inline-flex items-center justify-center shrink-0`}>
            {initials}
        </span>
    );
};

export const UserSelectWithAvatar: React.FC<Props> = ({ users, value, onValueChange, placeholder = 'Select user...', disabled }) => {
    const selected = users.find((u) => String(u.id) === value);
    return (
        <Select value={value} onValueChange={onValueChange} disabled={disabled}>
            <SelectTrigger>
                <div className="flex items-center gap-2 truncate">
                    {selected ? (
                        <>
                            <UserAvatar user={selected} size="sm" />
                            <span className="truncate">{selected.name}</span>
                        </>
                    ) : (
                        <SelectValue placeholder={placeholder} />
                    )}
                </div>
            </SelectTrigger>
            <SelectContent>
                {users.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>
                        <div className="flex items-center gap-2">
                            <UserAvatar user={u} size="sm" />
                            <div>
                                <div className="text-xs font-medium">{u.name}</div>
                                {u.email && <div className="text-[10px] text-muted-foreground">{u.email}</div>}
                            </div>
                        </div>
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
};
