import { useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Pin, Settings, TextSearch } from 'lucide-react';
import { tools, toolById } from '@/tools/registry';
import { FindContext, FindRegistry } from '@/ui/find/FindContext';
import { EmptyState } from '@/ui';
import { modLabel } from '@/lib/platform';
import { CommandPalette, type PaletteAction } from './CommandPalette';
import { FindBar, type FindBarHandle } from './FindBar';
import { useLastTool, usePins, useTheme } from './prefs';
import { openTool, useRoute } from './router';
import { SettingsDialog } from './SettingsDialog';
import { Sidebar } from './Sidebar';
import { togglePin } from './sidebarModel';
import { Titlebar } from './Titlebar';
import { Toaster } from './Toaster';
import { ToolView } from './ToolView';
import { useShortcuts } from './useShortcuts';

export function App() {
  const [theme, setTheme] = useTheme();
  const [pins, setPins] = usePins();
  const [lastTool, setLastTool] = useLastTool();
  const route = useRoute();
  const registry = useMemo(() => new FindRegistry(), []);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const findBar = useRef<FindBarHandle>(null);

  const current = route.name === 'tool' ? toolById.get(route.id) : undefined;

  // Home → reopen the last tool (or the first one).
  useEffect(() => {
    if (route.name !== 'home' || !tools.length) return;
    const first = tools[0];
    const target = lastTool && toolById.has(lastTool) ? lastTool : first?.id;
    if (target) openTool(target);
  }, [route.name, lastTool]);

  useEffect(() => {
    if (current) {
      setLastTool(current.id);
      document.title = `${current.name} · DevBench`;
    } else document.title = 'DevBench';
  }, [current, setLastTool]);

  // Find highlights belong to one tool; close the bar when switching (state adjusted during render).
  const [findToolId, setFindToolId] = useState(current?.id);
  if (findToolId !== current?.id) {
    setFindToolId(current?.id);
    setFindOpen(false);
  }

  const openFind = () => {
    const override = registry.getOverride();
    if (override) return override();
    if (findOpen) findBar.current?.focus();
    else setFindOpen(true);
  };

  useShortcuts({
    palette: () => setPaletteOpen((o) => !o),
    find: openFind,
    findNext: (back) => (findOpen ? findBar.current?.step(back ? -1 : 1) : openFind()),
    settings: () => setSettingsOpen(true),
    pinned: (n) => {
      const id = pins[n - 1];
      if (id && toolById.has(id)) openTool(id);
    },
  });

  const actions: PaletteAction[] = [
    ...(current
      ? [
          {
            id: 'pin',
            name: pins.includes(current.id) ? `Unpin ${current.name}` : `Pin ${current.name}`,
            icon: Pin,
            run: () => setPins((p) => togglePin(p, current.id)),
          },
        ]
      : []),
    { id: 'find', name: 'Find in tool', icon: TextSearch, hint: `${modLabel}F`, run: openFind },
    {
      id: 'theme',
      name: 'Change appearance',
      icon: Moon,
      hint: theme === 'system' ? 'System' : theme === 'light' ? 'Light' : 'Dark',
      run: () => setTheme((t) => (t === 'system' ? 'light' : t === 'light' ? 'dark' : 'system')),
    },
    {
      id: 'settings',
      name: 'Open settings',
      icon: Settings,
      hint: `${modLabel},`,
      run: () => setSettingsOpen(true),
    },
  ];

  return (
    <FindContext.Provider value={registry}>
      <div className="relative flex h-full flex-col bg-bg">
        <Titlebar
          title={current?.name}
          onSearch={() => setPaletteOpen(true)}
          onSettings={() => setSettingsOpen(true)}
        />
        <div className="flex min-h-0 flex-1">
          <Sidebar
            tools={tools}
            pins={pins}
            currentId={current?.id}
            onSearch={() => setPaletteOpen(true)}
            onSettings={() => setSettingsOpen(true)}
          />
          <main className="tool-container flex min-w-0 flex-1 flex-col">
            {current ? (
              <ToolView
                key={current.id}
                tool={current}
                pinned={pins.includes(current.id)}
                onTogglePin={() => setPins((p) => togglePin(p, current.id))}
              />
            ) : (
              <div className="m-auto max-w-md">
                <EmptyState>
                  <p className="m-0 font-display text-[15px] font-semibold text-fg">
                    {route.name === 'tool' ? 'That tool doesn’t exist' : 'No tools yet'}
                  </p>
                  <p className="m-0 mt-1">
                    {route.name === 'tool'
                      ? 'Pick a tool from the sidebar or press ⌘K.'
                      : 'Add one with npm run new-tool <id>. See CONTRIBUTING.md.'}
                  </p>
                </EmptyState>
              </div>
            )}
          </main>
        </div>
        <FindBar
          ref={findBar}
          registry={registry}
          open={findOpen}
          onClose={() => setFindOpen(false)}
        />
        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          tools={tools}
          actions={actions}
        />
        <SettingsDialog
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          theme={theme}
          onTheme={setTheme}
        />
        <Toaster />
      </div>
    </FindContext.Provider>
  );
}
