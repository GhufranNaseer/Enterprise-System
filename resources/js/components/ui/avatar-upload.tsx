import * as React from 'react';
import { Camera, Trash2, UploadCloud } from 'lucide-react';
import { cn, formatInitials } from '@/lib/utils';

interface AvatarUploadProps {
    file: File | null;
    existingUrl?: string | null;
    name?: string;
    onChange: (file: File | null) => void;
    invalid?: boolean;
    className?: string;
}

export function AvatarUpload({
    file,
    existingUrl = null,
    name = '',
    onChange,
    invalid = false,
    className,
}: AvatarUploadProps) {
    const inputRef = React.useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = React.useState(false);
    const [imgFailed, setImgFailed] = React.useState(false);

    const previewUrl = React.useMemo(() => {
        if (file) {
            return URL.createObjectURL(file);
        }
        return existingUrl || null;
    }, [file, existingUrl]);

    React.useEffect(() => {
        setImgFailed(false);
    }, [previewUrl]);

    React.useEffect(() => {
        return () => {
            if (file && previewUrl) {
                URL.revokeObjectURL(previewUrl);
            }
        };
    }, [file, previewUrl]);

    const handleFile = (incoming: File | null | undefined) => {
        if (!incoming) return;
        if (!incoming.type.startsWith('image/')) return;
        onChange(incoming);
    };

    return (
        <div
            onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                handleFile(e.dataTransfer.files?.[0]);
            }}
            className={cn(
                'flex items-center gap-3.5 rounded-md border border-dashed p-3 transition-colors',
                dragging ? 'border-primary bg-primary/5' : 'border-input bg-muted/20',
                invalid && 'border-destructive bg-destructive/5',
                className,
            )}
        >
            <input
                ref={inputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
            />

            <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="group relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-secondary text-sm font-semibold text-secondary-foreground cursor-pointer"
                aria-label="Upload profile picture"
            >
                {previewUrl && !imgFailed ? (
                    <img
                        src={previewUrl}
                        alt={name || 'Profile preview'}
                        onError={() => setImgFailed(true)}
                        className="h-full w-full object-cover"
                    />
                ) : (
                    <span>{name ? formatInitials(name) : <UploadCloud className="h-5 w-5 text-muted-foreground" />}</span>
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100">
                    <Camera className="h-4 w-4" />
                </span>
            </button>

            <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        className="inline-flex h-7 items-center gap-1.5 rounded-md border border-input bg-card px-2.5 text-[11px] font-medium text-foreground shadow-xs hover:bg-accent cursor-pointer"
                    >
                        <Camera className="h-3 w-3" />
                        {previewUrl ? 'Change Photo' : 'Upload Photo'}
                    </button>
                    {file && (
                        <button
                            type="button"
                            onClick={() => {
                                onChange(null);
                                if (inputRef.current) inputRef.current.value = '';
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-destructive hover:bg-destructive/10 cursor-pointer"
                        >
                            <Trash2 className="h-3 w-3" />
                            Remove
                        </button>
                    )}
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                    {file ? file.name : 'PNG, JPG, or WebP up to 2MB. Drag & drop supported.'}
                </p>
            </div>
        </div>
    );
}
