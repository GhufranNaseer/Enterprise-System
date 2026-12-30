import * as React from 'react';
import { Check, ChevronsUpDown, Search, X } from 'lucide-react';
import { Command } from 'cmdk';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn, formatInitials } from '@/lib/utils';

export interface MultiSelectOption {
    value: string;
    label: string;
    sublabel?: string;
    avatar?: string | null;
    initials?: string;
}

interface MultiSelectProps {
    options: MultiSelectOption[];
    value: string[];
    onChange: (values: string[]) => void;
    placeholder?: string;
    searchPlaceholder?: string;
    maxBadges?: number;
    disabled?: boolean;
    invalid?: boolean;
    className?: string;
}

export function MultiSelect({
    options,
    value,
    onChange,
    placeholder = 'Select items...',
    searchPlaceholder = 'Search...',
    maxBadges = 3,
    disabled = false,
    invalid = false,
    className,
}: MultiSelectProps) {
    const [open, setOpen] = React.useState(false);

    const selectedOptions = React.useMemo(
        () => options.filter((o) => value.includes(o.value)),
        [options, value],
    );

    const toggle = (val: string) => {
        if (value.includes(val)) {
            onChange(value.filter((v) => v !== val));
        } else {
            onChange([...value, val]);
        }
    };

    const remove = (val: string, e: React.MouseEvent) => {
        e.stopPropagation();
        onChange(value.filter((v) => v !== val));
    };

    const renderAvatar = (opt: MultiSelectOption) => {
        if (opt.avatar === undefined && opt.initials === undefined) return null;
        return (
            <Avatar className="h-4 w-4 shrink-0 border-border">
                {opt.avatar && <AvatarImage src={opt.avatar} alt={opt.label} />}
                <AvatarFallback className="text-[8px]">
                    {opt.initials ?? formatInitials(opt.label)}
                </AvatarFallback>
            </Avatar>
        );
    };

    return (
        <Popover open={open} onOpenChange={(next) => !disabled && setOpen(next)}>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    role="combobox"
                    aria-expanded={open}
                    aria-invalid={invalid}
                    disabled={disabled}
                    className={cn(
                        'flex min-h-8 w-full flex-wrap items-center justify-between gap-1.5 rounded-md border border-input bg-card px-2 py-1 text-left text-xs shadow-xs hover:bg-accent/40 focus:outline-none focus:ring-2 focus:ring-ring/40 aria-[invalid=true]:border-destructive disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
                        className,
                    )}
                >
                    <div className="flex flex-1 flex-wrap items-center gap-1 min-w-0">
                        {selectedOptions.length === 0 ? (
                            <span className="px-0.5 text-muted-foreground">{placeholder}</span>
                        ) : (
                            <>
                                {selectedOptions.slice(0, maxBadges).map((opt) => (
                                    <Badge
                                        key={opt.value}
                                        variant="secondary"
                                        className="gap-1 py-0.5 pl-1 pr-1 font-medium"
                                    >
                                        {renderAvatar(opt)}
                                        <span className="max-w-[110px] truncate">{opt.label}</span>
                                        <span
                                            role="button"
                                            tabIndex={0}
                                            aria-label={`Remove ${opt.label}`}
                                            onClick={(e) => remove(opt.value, e)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' || e.key === ' ') {
                                                    e.stopPropagation();
                                                    onChange(value.filter((v) => v !== opt.value));
                                                }
                                            }}
                                            className="rounded-sm hover:bg-foreground/10 p-0.5"
                                        >
                                            <X className="h-2.5 w-2.5" />
                                        </span>
                                    </Badge>
                                ))}
                                {selectedOptions.length > maxBadges && (
                                    <Badge variant="outline" className="text-[10px]">
                                        +{selectedOptions.length - maxBadges} more
                                    </Badge>
                                )}
                            </>
                        )}
                    </div>
                    <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
                </button>
            </PopoverTrigger>

            <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[240px] p-0" align="start">
                <Command className="flex flex-col">
                    <div className="flex items-center border-b border-border px-2.5">
                        <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <Command.Input
                            placeholder={searchPlaceholder}
                            className="flex h-8 w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
                        />
                    </div>

                    <div className="flex items-center justify-between border-b border-border px-2.5 py-1.5 text-[11px]">
                        <button
                            type="button"
                            onClick={() => onChange(options.map((o) => o.value))}
                            className="font-medium text-primary hover:underline cursor-pointer"
                        >
                            Select all
                        </button>
                        <button
                            type="button"
                            onClick={() => onChange([])}
                            className="text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                            Clear ({value.length})
                        </button>
                    </div>

                    <Command.List className="max-h-56 overflow-y-auto p-1">
                        <Command.Empty className="py-5 text-center text-xs text-muted-foreground">
                            No matches found.
                        </Command.Empty>
                        {options.map((opt) => {
                            const selected = value.includes(opt.value);
                            return (
                                <Command.Item
                                    key={opt.value}
                                    value={`${opt.label} ${opt.sublabel ?? ''}`}
                                    onSelect={() => toggle(opt.value)}
                                    className="flex items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-xs cursor-pointer aria-selected:bg-accent aria-selected:text-accent-foreground"
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        {renderAvatar(opt)}
                                        <div className="min-w-0">
                                            <div className="truncate font-medium">{opt.label}</div>
                                            {opt.sublabel && (
                                                <div className="truncate text-[11px] text-muted-foreground">
                                                    {opt.sublabel}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <Check
                                        className={cn(
                                            'h-3.5 w-3.5 shrink-0',
                                            selected ? 'opacity-100 text-primary' : 'opacity-0',
                                        )}
                                    />
                                </Command.Item>
                            );
                        })}
                    </Command.List>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
