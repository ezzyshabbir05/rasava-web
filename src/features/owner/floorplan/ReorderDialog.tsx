import {
  ArrowDownIcon,
  ArrowUpIcon,
  GripVerticalIcon,
} from '@/components/icons';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { moveItemInList } from './floorplan-utils.ts';

export interface ReorderItem {
  id: string;
  label: string;
  meta?: string;
}

export function reorderById<T extends { id: string }>(
  list: T[],
  fromId: string,
  toId: string,
): T[] | null {
  if (fromId === toId) return null;
  const fromIdx = list.findIndex((item) => item.id === fromId);
  const toIdx = list.findIndex((item) => item.id === toId);
  if (fromIdx === -1 || toIdx === -1) return null;
  const next = [...list];
  const [moved] = next.splice(fromIdx, 1);
  if (!moved) return null;
  next.splice(toIdx, 0, moved);
  return next;
}

export interface ReorderDialogProps {
  open: boolean;
  title: string;
  description: string;
  items: ReorderItem[];
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (orderedIds: string[]) => Promise<void>;
}

export function ReorderDialog({
  open,
  title,
  description,
  items,
  saving,
  onOpenChange,
  onSave,
}: ReorderDialogProps) {
  const [draft, setDraft] = useState<ReorderItem[]>(items);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(items);
      setDragId(null);
      setDragOverId(null);
    }
  }, [open, items]);

  const hasChanges = draft.some((item, idx) => item.id !== items[idx]?.id);

  function move(id: string, dir: 'up' | 'down') {
    const next = moveItemInList(draft, id, dir);
    if (next) setDraft(next);
  }

  async function handleSave() {
    if (!hasChanges) {
      onOpenChange(false);
      return;
    }
    await onSave(draft.map((item) => item.id));
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-80 rounded-lg border">
          <div>
            {draft.map((item, idx) => (
              <div key={item.id}>
                {idx > 0 ? <Separator /> : null}
                <div
                  draggable={!saving}
                  onDragStart={(e) => {
                    setDragId(item.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', item.id);
                  }}
                  onDragOver={(e) => {
                    if (!dragId || dragId === item.id) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverId !== item.id) setDragOverId(item.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverId === item.id) setDragOverId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const fromId = dragId ?? e.dataTransfer.getData('text/plain');
                    const next = fromId ? reorderById(draft, fromId, item.id) : null;
                    if (next) setDraft(next);
                    setDragId(null);
                    setDragOverId(null);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setDragOverId(null);
                  }}
                  className={cn(
                    'flex items-center gap-2.5 px-3 py-2.5 transition-colors select-none',
                    !saving && 'cursor-grab active:cursor-grabbing',
                    dragId === item.id && 'opacity-40',
                    dragOverId === item.id && 'bg-accent',
                  )}
                >
                  <GripVerticalIcon
                    className="text-muted-foreground size-4 shrink-0"
                    aria-hidden
                  />
                  <span className="text-muted-foreground w-5 text-xs tabular-nums">
                    {idx + 1}.
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium tabular-nums">
                      {item.label}
                    </p>
                    {item.meta ? (
                      <p className="text-muted-foreground truncate text-xs tabular-nums">
                        {item.meta}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Move ${item.label} up`}
                      disabled={saving || idx === 0}
                      onClick={() => move(item.id, 'up')}
                    >
                      <ArrowUpIcon />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Move ${item.label} down`}
                      disabled={saving || idx === draft.length - 1}
                      onClick={() => move(item.id, 'down')}
                    >
                      <ArrowDownIcon />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={saving}>
              Cancel
            </Button>
          </DialogClose>
          <Button
            type="button"
            disabled={saving || !hasChanges}
            onClick={() => void handleSave()}
          >
            {saving ? 'Saving…' : 'Save order'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
