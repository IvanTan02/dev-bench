import { useMemo } from 'react';
import { Search, Settings, ShieldCheck } from 'lucide-react';
import { Kbd, cx } from '@/ui';
import { modLabel } from '@/lib/platform';
import type { ToolManifest } from '@/tools/types';
import { openTool } from './router';
import { buildSidebar } from './sidebarModel';

function Item({
  tool,
  active,
  shortcut,
}: {
  tool: ToolManifest;
  active: boolean;
  shortcut?: number;
}) {
  const Icon = tool.icon;
  return (
    <button
      type="button"
      onClick={() => openTool(tool.id)}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'flex h-10 w-full shrink-0 items-center gap-3 rounded-[10px] px-3.5 text-left text-[13.5px] transition-colors duration-150',
        active ? 'bg-accent-subtle font-medium' : 'hover:bg-fg/[0.06]',
      )}
    >
      <Icon
        size={16}
        strokeWidth={1.5}
        aria-hidden
        className={active ? 'text-accent' : 'text-muted'}
      />
      <span className="truncate">{tool.name}</span>
      {shortcut && (
        <span className="ml-auto">
          <Kbd>
            {modLabel}
            {shortcut}
          </Kbd>
        </span>
      )}
    </button>
  );
}

const Heading = ({ children }: { children: string }) => (
  <div className="px-3.5 pt-[18px] pb-1.5 text-[12px] font-medium text-muted">{children}</div>
);

export function Sidebar({
  tools,
  pins,
  currentId,
  onSearch,
  onSettings,
}: {
  tools: readonly ToolManifest[];
  pins: readonly string[];
  currentId?: string;
  onSearch: () => void;
  onSettings: () => void;
}) {
  const model = useMemo(() => buildSidebar(tools, pins), [tools, pins]);
  return (
    <nav
      aria-label="Tools"
      className="flex w-60 shrink-0 flex-col overflow-hidden border-r border-border bg-sidebar"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain p-3">
        <button
          type="button"
          onClick={onSearch}
          className="mb-1 flex h-10 shrink-0 items-center gap-3 rounded-[10px] border border-border-strong bg-surface px-3.5 text-[13.5px] text-muted"
        >
          <Search size={16} strokeWidth={1.5} aria-hidden />
          Search
          <span className="ml-auto">
            <Kbd>{modLabel}K</Kbd>
          </span>
        </button>
        {model.pinned.length > 0 && (
          <>
            <Heading>Pinned</Heading>
            {model.pinned.map((t, i) => (
              <Item key={`pin-${t.id}`} tool={t} active={t.id === currentId} shortcut={i + 1} />
            ))}
          </>
        )}
        {model.groups.map((g) => (
          <div key={g.category} className="contents">
            <Heading>{g.label}</Heading>
            {g.tools.map((t) => (
              <Item key={t.id} tool={t} active={t.id === currentId} />
            ))}
          </div>
        ))}
        {tools.length === 0 && (
          <p className="px-3.5 pt-4 text-[12.5px] text-muted">No tools yet.</p>
        )}
      </div>
      <div className="flex shrink-0 flex-col gap-0.5 border-t border-border bg-sidebar px-3 pt-2.5 pb-3">
        <button
          type="button"
          onClick={onSettings}
          className="flex h-10 items-center gap-3 rounded-[10px] px-3.5 text-[13.5px] hover:bg-fg/[0.06]"
        >
          <Settings size={16} strokeWidth={1.5} className="text-muted" aria-hidden />
          Settings
          <span className="ml-auto">
            <Kbd>{modLabel},</Kbd>
          </span>
        </button>
        <div className="flex items-center gap-2 px-3.5 pt-2 text-[12px] text-muted">
          <ShieldCheck size={14} strokeWidth={1.5} aria-hidden />
          Local only · no network
        </div>
      </div>
    </nav>
  );
}
