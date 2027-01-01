import { Building2, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

export interface OrgTreeNode {
    id: number;
    name: string;
    parent_id: number | null;
    employees_count: number;
    children_count: number;
}

export function OrgHierarchyTree({
    items,
    onSelect,
}: {
    items: OrgTreeNode[];
    onSelect?: (item: OrgTreeNode) => void;
}) {
    const byParent = new Map<number | null, OrgTreeNode[]>();
    const ids = new Set(items.map((i) => i.id));

    for (const item of items) {
        const key = item.parent_id && ids.has(item.parent_id) ? item.parent_id : null;
        const list = byParent.get(key) ?? [];
        list.push(item);
        byParent.set(key, list);
    }

    const renderBranch = (parentId: number | null, depth = 0) => {
        const nodes = byParent.get(parentId) ?? [];
        if (nodes.length === 0) return null;

        return (
            <div className={depth > 0 ? 'ml-6 border-l border-border/70 pl-4 space-y-2 mt-2' : 'space-y-3'}>
                {nodes.map((node) => (
                    <div key={node.id}>
                        <div
                            onClick={() => onSelect?.(node)}
                            className={`flex items-center justify-between rounded-md border border-border bg-card px-3.5 py-2.5 text-xs transition-colors ${
                                onSelect ? 'cursor-pointer hover:border-primary/40 hover:bg-muted/30' : ''
                            }`}
                        >
                            <div className="flex items-center gap-2">
                                <Building2 className="h-3.5 w-3.5 text-primary" />
                                <span className="font-semibold text-foreground">{node.name}</span>
                                {node.children_count > 0 && (
                                    <Badge variant="outline" className="text-[10px]">
                                        {node.children_count} sub
                                    </Badge>
                                )}
                            </div>
                            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                                <Users className="h-3 w-3" /> {node.employees_count}
                            </span>
                        </div>
                        {renderBranch(node.id, depth + 1)}
                    </div>
                ))}
            </div>
        );
    };

    return (
        <Card className="p-4">
            {items.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">No hierarchy records to display.</p>
            ) : (
                renderBranch(null, 0)
            )}
        </Card>
    );
}
