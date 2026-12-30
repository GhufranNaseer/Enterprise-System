import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface KanbanItem {
    id: string;
    code?: string;
    title: string;
    subtitle?: string;
    columnId: string;
    assignee?: string;
    due?: string;
    badge?: string;
}

export interface KanbanColumn {
    id: string;
    title: string;
    color?: string;
}

interface KanbanBoardProps {
    columns: KanbanColumn[];
    items: KanbanItem[];
    onMove: (itemId: string, targetColumnId: string) => void;
    onItemClick?: (item: KanbanItem) => void;
}

export function KanbanBoard({ columns, items, onMove, onItemClick }: KanbanBoardProps) {
    const [draggingId, setDraggingId] = useState<string | null>(null);
    const [hoverColId, setHoverColId] = useState<string | null>(null);

    return (
        <div className="flex gap-3 overflow-x-auto pb-2">
            {columns.map((col) => {
                const colItems = items.filter((item) => item.columnId === col.id);
                const isOver = hoverColId === col.id;

                return (
                    <div
                        key={col.id}
                        onDragOver={(e) => {
                            e.preventDefault();
                            setHoverColId(col.id);
                        }}
                        onDragLeave={() => setHoverColId((cur) => (cur === col.id ? null : cur))}
                        onDrop={(e) => {
                            e.preventDefault();
                            const id = e.dataTransfer.getData('text/plain') || draggingId;
                            if (id) onMove(id, col.id);
                            setDraggingId(null);
                            setHoverColId(null);
                        }}
                        className={cn(
                            'flex w-72 shrink-0 flex-col rounded-md border bg-muted/30 p-2.5 min-h-[280px] transition-colors',
                            isOver ? 'border-primary bg-primary/5' : 'border-border',
                        )}
                    >
                        <div className="mb-2.5 flex items-center justify-between px-1">
                            <div className="flex items-center gap-2">
                                <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: col.color ?? '#64748b' }}
                                />
                                <span className="text-xs font-semibold text-foreground">
                                    {col.title}
                                </span>
                            </div>
                            <Badge variant="secondary">{colItems.length}</Badge>
                        </div>

                        <div className="flex-1 space-y-2">
                            {colItems.length === 0 ? (
                                <div className="rounded border border-dashed border-border p-4 text-center text-[11px] text-muted-foreground">
                                    Drop card here
                                </div>
                            ) : (
                                colItems.map((item) => (
                                    <Card
                                        key={item.id}
                                        draggable
                                        onDragStart={(e) => {
                                            setDraggingId(item.id);
                                            e.dataTransfer.setData('text/plain', item.id);
                                        }}
                                        onDragEnd={() => {
                                            setDraggingId(null);
                                            setHoverColId(null);
                                        }}
                                        onClick={() => onItemClick?.(item)}
                                        className={cn(
                                            'p-3 space-y-1.5 cursor-grab active:cursor-grabbing hover:border-ring/50 transition-all',
                                            draggingId === item.id && 'opacity-50',
                                        )}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            {item.code && (
                                                <span className="font-mono text-[10px] text-muted-foreground">
                                                    {item.code}
                                                </span>
                                            )}
                                            {item.badge && (
                                                <Badge variant="outline" className="text-[10px]">
                                                    {item.badge}
                                                </Badge>
                                            )}
                                        </div>
                                        <div className="text-xs font-medium text-foreground leading-snug">
                                            {item.title}
                                        </div>
                                        {item.subtitle && (
                                            <p className="text-[11px] text-muted-foreground truncate">
                                                {item.subtitle}
                                            </p>
                                        )}
                                        {(item.assignee || item.due) && (
                                            <div className="flex items-center justify-between pt-1 text-[11px] text-muted-foreground">
                                                <span className="truncate">{item.assignee ?? ''}</span>
                                                <span className="tabular-nums shrink-0">{item.due ?? ''}</span>
                                            </div>
                                        )}
                                    </Card>
                                ))
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
