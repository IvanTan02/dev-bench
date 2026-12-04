import { Component, Suspense, useState, type ReactNode } from 'react';
import { Pin, PinOff } from 'lucide-react';
import { ErrorBanner, IconButton } from '@/ui';
import { ToolActionsSlot } from '@/ui/ToolActions';
import type { ToolManifest } from '@/tools/types';

class ToolErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-6 rounded-panel border border-border bg-surface">
        <ErrorBanner message="This tool hit an unexpected error. Switch tools and come back, or clear its input in Settings → Clear saved data." />
      </div>
    );
  }
}

export function ToolView({
  tool,
  pinned,
  onTogglePin,
}: {
  tool: ToolManifest;
  pinned: boolean;
  onTogglePin: () => void;
}) {
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const Tool = tool.component;
  return (
    <ToolActionsSlot.Provider value={slot}>
      <header className="flex flex-wrap items-end gap-4 px-6 pt-6 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <h1 className="m-0 font-display text-[20px] leading-7 font-semibold tracking-[-0.02em]">
              {tool.name}
            </h1>
            <IconButton
              icon={pinned ? PinOff : Pin}
              label={pinned ? 'Unpin from sidebar' : 'Pin to sidebar'}
              active={pinned}
              onClick={onTogglePin}
              className="size-7"
            />
          </div>
          <p className="m-0 mt-0.5 text-[13.5px] text-muted">{tool.description}</p>
        </div>
        <div ref={setSlot} className="ml-auto flex items-center gap-2" />
      </header>
      <div className="flex min-h-0 flex-1 flex-col">
        <ToolErrorBoundary>
          <Suspense fallback={null}>
            <Tool />
          </Suspense>
        </ToolErrorBoundary>
      </div>
    </ToolActionsSlot.Provider>
  );
}
