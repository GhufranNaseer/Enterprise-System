import * as React from 'react';
import { FileText, UploadCloud, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FileUploadProps {
    files: File[];
    onChange: (files: File[]) => void;
    accept?: string;
    multiple?: boolean;
    hint?: string;
    className?: string;
}

function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileUpload({
    files,
    onChange,
    accept,
    multiple = true,
    hint = 'PDF, images, or office documents (demo only, not uploaded)',
    className,
}: FileUploadProps) {
    const [dragging, setDragging] = React.useState(false);
    const inputRef = React.useRef<HTMLInputElement>(null);

    const addFiles = (incoming: FileList | null) => {
        if (!incoming) return;
        const arr = Array.from(incoming);
        onChange(multiple ? [...files, ...arr] : arr.slice(0, 1));
    };

    return (
        <div className={cn('space-y-2', className)}>
            <div
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    addFiles(e.dataTransfer.files);
                }}
                className={cn(
                    'flex flex-col items-center justify-center rounded-md border border-dashed border-input bg-muted/30 px-4 py-5 text-center cursor-pointer transition-colors hover:bg-muted/60',
                    dragging && 'border-primary bg-primary/5',
                )}
            >
                <input
                    ref={inputRef}
                    type="file"
                    accept={accept}
                    multiple={multiple}
                    className="hidden"
                    onChange={(e) => addFiles(e.target.files)}
                />
                <UploadCloud className="h-5 w-5 text-muted-foreground mb-1.5" />
                <p className="text-xs font-medium text-foreground">
                    Click to attach or drag files here
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>
            </div>

            {files.length > 0 && (
                <ul className="space-y-1.5">
                    {files.map((file, idx) => (
                        <li
                            key={`${file.name}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-1.5"
                        >
                            <div className="flex items-center gap-2 min-w-0">
                                <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                <span className="truncate text-xs font-medium">{file.name}</span>
                                <span className="text-[11px] text-muted-foreground shrink-0">
                                    {formatSize(file.size)}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => onChange(files.filter((_, i) => i !== idx))}
                                className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-destructive cursor-pointer"
                                aria-label="Remove file"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
