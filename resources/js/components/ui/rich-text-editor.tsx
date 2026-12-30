import { useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import { Table } from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableHeader from '@tiptap/extension-table-header';
import TableCell from '@tiptap/extension-table-cell';
import {
    AtSign,
    Bold,
    Heading2,
    Italic,
    Link2,
    List,
    ListOrdered,
    Plus,
    Strikethrough,
    Table as TableIcon,
    Trash2,
    Underline as UnderlineIcon,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn, formatInitials } from '@/lib/utils';

export interface MentionUser {
    id: string | number;
    name: string;
    avatar?: string | null;
}

interface RichTextEditorProps {
    value: string;
    onChange: (html: string) => void;
    placeholder?: string;
    mentionUsers?: MentionUser[];
    onMention?: (user: MentionUser) => void;
    className?: string;
}

export function RichTextEditor({
    value,
    onChange,
    placeholder = 'Write a message or paste a table from Excel / Sheets...',
    mentionUsers = [],
    onMention,
    className,
}: RichTextEditorProps) {
    const [mentionOpen, setMentionOpen] = useState(false);

    const editor = useEditor({
        extensions: [
            StarterKit.configure({ heading: { levels: [2, 3] } }),
            Underline,
            Link.configure({ openOnClick: false }),
            Placeholder.configure({ placeholder }),
            Table.configure({ resizable: true }),
            TableRow,
            TableHeader,
            TableCell,
        ],
        content: value,
        editorProps: {
            attributes: {
                class: 'tiptap-content px-3 py-2.5 text-foreground',
            },
        },
        onUpdate: ({ editor: ed }) => {
            onChange(ed.getHTML());
        },
    });

    if (!editor) return null;

    const btnClass = (active: boolean) =>
        cn(
            'inline-flex h-7 w-7 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer transition-colors',
            active && 'bg-primary/12 text-primary',
        );

    const setLink = () => {
        const prev = editor.getAttributes('link').href ?? '';
        const url = window.prompt('Enter URL', prev);
        if (url === null) return;
        if (url === '') {
            editor.chain().focus().extendMarkRange('link').unsetLink().run();
        } else {
            editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
        }
    };

    const insertMention = (user: MentionUser) => {
        editor
            .chain()
            .focus()
            .insertContent(`<span class="mention-chip" data-mention-id="${user.id}">@${user.name}</span>&nbsp;`)
            .run();
        onMention?.(user);
        setMentionOpen(false);
    };

    const inTable = editor.isActive('table');

    return (
        <div className={cn('overflow-hidden rounded-md border border-input bg-card shadow-xs focus-within:ring-2 focus-within:ring-ring/40 focus-within:border-ring', className)}>
            {/* Toolbar */}
            <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-muted/40 px-2 py-1.5">
                <button type="button" onClick={() => editor.chain().focus().toggleBold().run()} className={btnClass(editor.isActive('bold'))} title="Bold">
                    <Bold className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()} className={btnClass(editor.isActive('italic'))} title="Italic">
                    <Italic className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => editor.chain().focus().toggleUnderline().run()} className={btnClass(editor.isActive('underline'))} title="Underline">
                    <UnderlineIcon className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => editor.chain().focus().toggleStrike().run()} className={btnClass(editor.isActive('strike'))} title="Strikethrough">
                    <Strikethrough className="h-3.5 w-3.5" />
                </button>

                <span className="mx-1 h-4 w-px bg-border" />

                <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={btnClass(editor.isActive('heading', { level: 2 }))} title="Heading">
                    <Heading2 className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => editor.chain().focus().toggleBulletList().run()} className={btnClass(editor.isActive('bulletList'))} title="Bullet List">
                    <List className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => editor.chain().focus().toggleOrderedList().run()} className={btnClass(editor.isActive('orderedList'))} title="Numbered List">
                    <ListOrdered className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={setLink} className={btnClass(editor.isActive('link'))} title="Insert Link">
                    <Link2 className="h-3.5 w-3.5" />
                </button>

                <span className="mx-1 h-4 w-px bg-border" />

                <button
                    type="button"
                    onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
                    className={cn(btnClass(inTable), 'w-auto px-1.5 gap-1 text-[11px] font-medium')}
                    title="Insert Table"
                >
                    <TableIcon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Table</span>
                </button>

                {inTable && (
                    <>
                        <button
                            type="button"
                            onClick={() => editor.chain().focus().addRowAfter().run()}
                            className="inline-flex h-7 items-center gap-0.5 rounded-sm border border-border bg-card px-1.5 text-[10px] font-medium hover:bg-accent cursor-pointer"
                        >
                            <Plus className="h-3 w-3" /> Row
                        </button>
                        <button
                            type="button"
                            onClick={() => editor.chain().focus().addColumnAfter().run()}
                            className="inline-flex h-7 items-center gap-0.5 rounded-sm border border-border bg-card px-1.5 text-[10px] font-medium hover:bg-accent cursor-pointer"
                        >
                            <Plus className="h-3 w-3" /> Col
                        </button>
                        <button
                            type="button"
                            onClick={() => editor.chain().focus().deleteTable().run()}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-destructive hover:bg-destructive/10 cursor-pointer"
                            title="Delete Table"
                        >
                            <Trash2 className="h-3 w-3" />
                        </button>
                    </>
                )}

                {mentionUsers.length > 0 && (
                    <>
                        <span className="mx-1 h-4 w-px bg-border" />
                        <Popover open={mentionOpen} onOpenChange={setMentionOpen}>
                            <PopoverTrigger asChild>
                                <button
                                    type="button"
                                    className={cn(btnClass(mentionOpen), 'w-auto px-1.5 gap-1 text-[11px] font-medium')}
                                    title="Mention User"
                                >
                                    <AtSign className="h-3.5 w-3.5" />
                                    <span className="hidden sm:inline">Mention</span>
                                </button>
                            </PopoverTrigger>
                            <PopoverContent className="w-56 p-1" align="start">
                                <div className="max-h-52 overflow-y-auto space-y-0.5">
                                    {mentionUsers.map((u) => (
                                        <button
                                            key={u.id}
                                            type="button"
                                            onClick={() => insertMention(u)}
                                            className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-xs hover:bg-accent cursor-pointer text-left"
                                        >
                                            <Avatar className="h-5 w-5">
                                                {u.avatar && <AvatarImage src={u.avatar} alt={u.name} />}
                                                <AvatarFallback className="text-[8px]">{formatInitials(u.name)}</AvatarFallback>
                                            </Avatar>
                                            <span className="truncate font-medium">{u.name}</span>
                                        </button>
                                    ))}
                                </div>
                            </PopoverContent>
                        </Popover>
                    </>
                )}
            </div>

            <EditorContent editor={editor} />
        </div>
    );
}
