import { Download, ExternalLink, FileText, X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export interface PreviewFile {
    name: string;
    url: string;
    mime?: string;
    size?: string;
}

interface FileLightboxProps {
    file: PreviewFile | null;
    onClose: () => void;
}

function isImage(file: PreviewFile): boolean {
    if (file.mime?.startsWith('image/')) return true;
    return /\.(png|jpe?g|gif|webp|svg|bmp)(\?.*)?$/i.test(file.url || file.name);
}

function isPdf(file: PreviewFile): boolean {
    if (file.mime === 'application/pdf') return true;
    return /\.pdf(\?.*)?$/i.test(file.url || file.name);
}

export function FileLightbox({ file, onClose }: FileLightboxProps) {
    return (
        <Dialog open={Boolean(file)} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-4xl p-0 gap-0">
                {file && (
                    <>
                        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 pr-12">
                            <div className="min-w-0">
                                <DialogTitle className="truncate text-sm font-semibold">
                                    {file.name}
                                </DialogTitle>
                                {file.size && (
                                    <p className="text-[11px] text-muted-foreground">{file.size}</p>
                                )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                                <Button variant="outline" size="sm" asChild>
                                    <a href={file.url} target="_blank" rel="noreferrer">
                                        <ExternalLink className="h-3.5 w-3.5" /> Open
                                    </a>
                                </Button>
                                <Button variant="outline" size="sm" asChild>
                                    <a href={file.url} download={file.name}>
                                        <Download className="h-3.5 w-3.5" /> Download
                                    </a>
                                </Button>
                                <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
                                    <X className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>

                        <div className="flex max-h-[75vh] min-h-[280px] items-center justify-center overflow-auto bg-muted/40 p-4">
                            {isImage(file) ? (
                                <img
                                    src={file.url}
                                    alt={file.name}
                                    className="max-h-[68vh] max-w-full rounded-md object-contain shadow-sm"
                                />
                            ) : isPdf(file) ? (
                                <iframe
                                    src={file.url}
                                    title={file.name}
                                    className="h-[68vh] w-full rounded-md border border-border bg-white"
                                />
                            ) : (
                                <div className="flex flex-col items-center gap-2 text-center py-10">
                                    <FileText className="h-10 w-10 text-muted-foreground" />
                                    <p className="text-xs font-medium">Preview unavailable for this file type</p>
                                    <Button size="sm" asChild>
                                        <a href={file.url} download={file.name}>
                                            <Download className="h-3.5 w-3.5" /> Download File
                                        </a>
                                    </Button>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
