import * as React from 'react';
import { X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface TagInputProps {
    value: string[];
    onChange: (tags: string[]) => void;
    placeholder?: string;
    suggestions?: string[];
    disabled?: boolean;
    className?: string;
}

export function TagInput({
    value,
    onChange,
    placeholder = 'Type and press Enter...',
    suggestions = [],
    disabled = false,
    className,
}: TagInputProps) {
    const [input, setInput] = React.useState('');
    const [focused, setFocused] = React.useState(false);

    const addTag = (raw: string) => {
        const clean = raw.trim().replace(/,$/, '');
        if (!clean) return;
        if (value.some((t) => t.toLowerCase() === clean.toLowerCase())) {
            setInput('');
            return;
        }
        onChange([...value, clean]);
        setInput('');
    };

    const filteredSuggestions = suggestions.filter(
        (s) =>
            !value.some((t) => t.toLowerCase() === s.toLowerCase()) &&
            (!input.trim() || s.toLowerCase().includes(input.trim().toLowerCase())),
    );

    return (
        <div className={cn('relative', className)}>
            <div
                className={cn(
                    'flex min-h-8 w-full flex-wrap items-center gap-1 rounded-md border border-input bg-card px-2 py-1 text-xs shadow-xs transition-colors',
                    focused && 'ring-2 ring-ring/40 border-ring',
                    disabled && 'opacity-50 pointer-events-none',
                )}
            >
                {value.map((tag) => (
                    <Badge key={tag} variant="secondary" className="gap-1 py-0.5 pl-2 pr-1">
                        <span>{tag}</span>
                        <button
                            type="button"
                            onClick={() => onChange(value.filter((t) => t !== tag))}
                            className="rounded-sm p-0.5 hover:bg-foreground/10 cursor-pointer"
                            aria-label={`Remove ${tag}`}
                        >
                            <X className="h-2.5 w-2.5" />
                        </button>
                    </Badge>
                ))}
                <input
                    type="text"
                    value={input}
                    disabled={disabled}
                    placeholder={value.length === 0 ? placeholder : ''}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setTimeout(() => setFocused(false), 120)}
                    onChange={(e) => {
                        const v = e.target.value;
                        if (v.includes(',')) {
                            v.split(',').forEach(addTag);
                        } else {
                            setInput(v);
                        }
                    }}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            addTag(input);
                        } else if (e.key === 'Backspace' && input === '' && value.length > 0) {
                            onChange(value.slice(0, -1));
                        }
                    }}
                    className="flex-1 min-w-[110px] bg-transparent py-0.5 text-xs outline-none placeholder:text-muted-foreground"
                />
            </div>

            {focused && filteredSuggestions.length > 0 && (
                <div className="absolute z-40 mt-1 max-h-40 w-full overflow-y-auto rounded-md border border-border bg-popover p-1 shadow-lg">
                    {filteredSuggestions.slice(0, 8).map((s) => (
                        <button
                            key={s}
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                addTag(s);
                            }}
                            className="block w-full rounded-sm px-2 py-1.5 text-left text-xs hover:bg-accent hover:text-accent-foreground cursor-pointer"
                        >
                            {s}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
