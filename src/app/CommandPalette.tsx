import { Command } from 'cmdk';
import { Search } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { CATEGORY_LABEL, type ToolManifest } from '@/tools/types';
import { openTool } from './router';

export interface PaletteAction {
  id: string;
  name: string;
  icon: LucideIcon;
  hint?: string;
  run: () => void;
}

const itemClass =
  'flex h-9 cursor-default items-center gap-2.5 rounded-control px-2.5 text-[13.5px] data-[selected=true]:bg-accent-subtle [&[data-selected=true]>svg]:text-accent';

export function CommandPalette({
  open,
  onOpenChange,
  tools,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tools: readonly ToolManifest[];
  actions: PaletteAction[];
}) {
  const run = (fn: () => void) => {
    onOpenChange(false);
    fn();
  };
  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="Command palette"
      overlayClassName="fixed inset-0 z-30 bg-overlay"
      contentClassName="fixed top-20 left-1/2 z-40 w-[min(580px,92vw)] -translate-x-1/2 overflow-hidden rounded-panel border border-border-strong bg-surface shadow-popover"
    >
      <div className="relative border-b border-border">
        <Search
          size={16}
          strokeWidth={1.5}
          className="absolute top-[18px] left-[18px] text-muted"
          aria-hidden
        />
        <Command.Input
          placeholder="Search tools and actions"
          className="h-[52px] w-full bg-transparent pr-4 pl-[46px] text-[15px] outline-none placeholder:text-subtle"
        />
      </div>
      <Command.List className="max-h-[360px] overflow-auto p-1.5">
        <Command.Empty className="px-5 py-10 text-center text-muted">
          {tools.length
            ? 'Nothing matches. Try another word.'
            : 'No tools yet. Add one with npm run new-tool.'}
        </Command.Empty>
        {tools.length > 0 && (
          <Command.Group
            heading="Tools"
            className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted"
          >
            {tools.map((t) => {
              const Icon = t.icon;
              return (
                <Command.Item
                  key={t.id}
                  value={`tool:${t.id}`}
                  keywords={[t.name, t.id, CATEGORY_LABEL[t.category], ...t.keywords]}
                  onSelect={() => run(() => openTool(t.id))}
                  className={itemClass}
                >
                  <Icon size={16} strokeWidth={1.5} className="text-muted" aria-hidden />
                  <span>{t.name}</span>
                  <span className="ml-auto text-[12px] text-muted">
                    {CATEGORY_LABEL[t.category]}
                  </span>
                </Command.Item>
              );
            })}
          </Command.Group>
        )}
        <Command.Group
          heading="Actions"
          className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted"
        >
          {actions.map((a) => {
            const Icon = a.icon;
            return (
              <Command.Item
                key={a.id}
                value={`action:${a.id}`}
                keywords={[a.name]}
                onSelect={() => run(a.run)}
                className={itemClass}
              >
                <Icon size={16} strokeWidth={1.5} className="text-muted" aria-hidden />
                <span>{a.name}</span>
                {a.hint && <span className="ml-auto text-[12px] text-muted">{a.hint}</span>}
              </Command.Item>
            );
          })}
        </Command.Group>
      </Command.List>
      <div className="flex gap-[18px] border-t border-border bg-sidebar px-4 py-2.5 text-[12px] text-muted">
        <span>↑ ↓ Move</span>
        <span>↵ Open</span>
        <span>esc Close</span>
      </div>
    </Command.Dialog>
  );
}
