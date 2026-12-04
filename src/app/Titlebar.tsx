import { Settings } from 'lucide-react';
import { Button, IconButton, Kbd } from '@/ui';
import { modLabel } from '@/lib/platform';

/** 44 px titlebar. The window uses an overlay title bar, so this strip is the drag region. */
export function Titlebar({
  title,
  onSearch,
  onSettings,
}: {
  title?: string;
  onSearch: () => void;
  onSettings: () => void;
}) {
  return (
    <header
      data-tauri-drag-region
      className="flex h-11 shrink-0 items-center gap-3 border-b border-border bg-sidebar pr-4 pl-[92px]"
    >
      <div data-tauri-drag-region className="flex items-center gap-2 text-[13px] text-muted">
        <span data-tauri-drag-region>DevBench</span>
        {title && (
          <>
            <span data-tauri-drag-region className="text-subtle">
              /
            </span>
            <b data-tauri-drag-region className="font-medium text-fg">
              {title}
            </b>
          </>
        )}
      </div>
      <div className="ml-auto flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onSearch} className="gap-2">
          Search tools <Kbd>{modLabel}K</Kbd>
        </Button>
        <IconButton icon={Settings} label={`Settings (${modLabel},)`} onClick={onSettings} />
      </div>
    </header>
  );
}
