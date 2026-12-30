import * as React from 'react';
import { Check, ChevronsUpDown, Search } from 'lucide-react';
import { Command } from 'cmdk';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn, formatInitials } from '@/lib/utils';

export interface ComboboxOption {
    value: string;
    label: string;
    sublabel?: string;
    avatar?: string | null;
    initials?: string;
}

interface ComboboxProps {
    options: ComboboxOption[];
    value?: string;
    onValueChange?: (value: string) => void;
    placeholder?: string;
    searchPlaceholder?: string;
    emptyText?: string;
    invalid?: boolean;
    className?: string;
}

export function Combobox({
    options,
    value = '',
    onValueChange,
    placeholder = 'Select option...',
    searchPlaceholder = 'Search...',
    emptyText = 'No matches found.',
    invalid = false,
    className,
}: ComboboxProps) {
    const [open, setOpen] = React.useState(false);
    const selected = options.find((o) => o.value === value);

    const renderAvatar = (opt: ComboboxOption) => {
        if (opt.avatar === undefined && opt.initials === undefined) return null;
        return (
            <Avatar className="h-5 w-5 shrink-0 border-border">
                {opt.avatar && <AvatarImage src={opt.avatar} alt={opt.label} />}
                <AvatarFallback className="text-[9px]">
                    {opt.initials ?? formatInitials(opt.label)}
                </AvatarFallback>
            </Avatar>
        );
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    role="combobox"
                    aria-expanded={open}
                    aria-invalid={invalid}
                    className={cn(
                        'flex h-8 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-2.5 py-1 text-xs shadow-xs hover:bg-accent/40 focus:outline-none focus:ring-2 focus:ring-ring/40 aria-[invalid=true]:border-destructive cursor-pointer',
                        className,
                    )}
                >
                    <span className={cn('flex items-center gap-2 min-w-0 truncate', !selected && 'text-muted-foreground')}>
                        {selected && renderAvatar(selected)}
                        <span className="truncate">{selected ? selected.label : placeholder}</span>
                    </span>
                    <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
                </button>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[220px] p-0" align="start">
                <Command className="flex flex-col">
                    <div className="flex items-center border-b border-border px-2.5">
                        <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <Command.Input
                            placeholder={searchPlaceholder}
                            className="flex h-8 w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
                        />
                    </div>
                    <Command.List className="max-h-60 overflow-y-auto p-1">
                        <Command.Empty className="py-5 text-center text-xs text-muted-foreground">
                            {emptyText}
                        </Command.Empty>
                        {options.map((option) => (
                            <Command.Item
                                key={option.value}
                                value={`${option.label} ${option.sublabel ?? ''}`}
                                onSelect={() => {
                                    onValueChange?.(option.value);
                                    setOpen(false);
                                }}
                                className="flex items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-xs cursor-pointer aria-selected:bg-accent aria-selected:text-accent-foreground"
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    {renderAvatar(option)}
                                    <div className="min-w-0">
                                        <div className="truncate font-medium">{option.label}</div>
                                        {option.sublabel && (
                                            <div className="truncate text-[11px] text-muted-foreground">
                                                {option.sublabel}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                {value === option.value && (
                                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                                )}
                            </Command.Item>
                        ))}
                    </Command.List>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
