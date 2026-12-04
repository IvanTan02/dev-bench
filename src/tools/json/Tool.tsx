import { useMemo, useState, type DragEvent } from 'react';
import { json } from '@codemirror/lang-json';
import { EditorView, highlightWhitespace } from '@codemirror/view';
import {
  ChevronsDownUp,
  ChevronsUpDown,
  PanelLeftClose,
  PanelLeftOpen,
  TriangleAlert,
} from 'lucide-react';
import { usePersistentState } from '@/lib/usePersistentState';
import {
  Button,
  CopyButton,
  Editor,
  EmptyState,
  ErrorBanner,
  IconButton,
  Pane,
  PaneHeader,
  Segmented,
  SplitPane,
  StatusBar,
  Toggle,
  ToolActions,
  Workspace,
  cx,
  errorMarker,
  syntaxColors,
} from '@/ui';
import { formatBytes, type Analysis, type Indent } from './logic';
import { NoTable, Table } from './Table';
import { ancestors, buildTable, findArrays, nodeAt } from './tableLogic';
import { DEFAULT_EXPANSION, Tree, type Expansion } from './Tree';
import { useAnalysis } from './useAnalysis';

const TOOL_ID = 'json';
/** Larger inputs aren't saved for next launch (slow to restore, and may be sensitive). */
const PERSIST_LIMIT = 1024 * 1024;
const SAMPLE = `{
  "id": 12345678901234567890,
  "name": "DevBench",
  "offline": true,
  "tools": [
    { "id": "timestamp", "category": "time", "since": "2026-12-04" },
    { "id": "json", "category": "data", "since": null }
  ],
  "price": 0.00
}`;

type View = 'formatted' | 'tree' | 'table';
const INDENT_OPTIONS = [
  { value: '2', label: '2' },
  { value: '4', label: '4' },
  { value: 'tab', label: 'Tab' },
  { value: 'minify', label: 'Minify' },
] as const;
const VIEW_OPTIONS = [
  { value: 'formatted', label: 'Formatted' },
  { value: 'tree', label: 'Tree' },
  { value: 'table', label: 'Table' },
] as const;

const jsonLang = json();
// Show tab characters as faint arrows (spaces stay plain), so Tab and 4 spaces look different.
const showTabs = [
  highlightWhitespace(),
  EditorView.theme({
    '.cm-highlightSpace': { backgroundImage: 'none' },
    '.cm-highlightTab': { opacity: '0.3' },
  }),
];
/** Above this, syntax colouring is skipped: CodeMirror's parser would block the UI in ~100 ms slices. */
const HIGHLIGHT_LIMIT = 1024 * 1024;

// UI only: parsing and formatting live in logic.ts (run in a worker for large input).
export function Tool() {
  const [saved, setSaved] = usePersistentState(TOOL_ID, 'input', SAMPLE);
  const [input, setInputState] = useState(saved);
  const [indent, setIndent] = usePersistentState<Indent>(TOOL_ID, 'indent', '2');
  const [sortKeys, setSortKeys] = usePersistentState(TOOL_ID, 'sortKeys', false);
  const [view, setView] = usePersistentState<View>(TOOL_ID, 'view', 'formatted');
  const [expansion, setExpansion] = useState<Expansion>(DEFAULT_EXPANSION);
  const [dragging, setDragging] = useState(false);
  // Hide the input to give the output (e.g. a wide table) the whole workspace.
  const [inputHiddenPref, setInputHidden] = usePersistentState(TOOL_ID, 'inputHidden', false);
  const [reveal, setReveal] = useState<{ path: string } | undefined>();
  const [tablePath, setTablePath] = useState<string | null>(null);

  const setInput = (text: string) => {
    setInputState(text);
    setSaved(text.length <= PERSIST_LIMIT ? text : '');
  };

  const { result, busy } = useAnalysis(input, indent, sortKeys);
  const error = result && !result.ok ? result : null;

  // While the input is invalid, keep showing the last valid result (dimmed).
  const [lastGood, setLastGood] = useState<Analysis | null>(null);
  if (result?.ok && result.value !== lastGood) setLastGood(result.value);
  const shown = result?.ok ? result.value : input.trim() ? lastGood : null;
  // Never hide the only place you can paste into.
  const inputHidden = inputHiddenPref && input.trim() !== '';

  // Table view: the array chosen in the picker or the tree, else the root array, else the first one.
  const root = shown?.root;
  const arrays = useMemo(() => (root ? findArrays(root) : []), [root]);
  const picked = root && tablePath ? nodeAt(root, tablePath) : null;
  const sourcePath =
    picked?.kind === 'array' ? tablePath : root?.kind === 'array' ? '$' : (arrays[0]?.path ?? null);
  const source = root && sourcePath ? nodeAt(root, sourcePath) : null;
  const table = useMemo(
    () => (source?.kind === 'array' && sourcePath ? buildTable(source, sourcePath) : null),
    [source, sourcePath],
  );

  const openInTree = (path: string) => {
    const overrides = new Map(expansion.overrides);
    for (const p of [...ancestors(path), path]) overrides.set(p, true);
    setExpansion({ ...expansion, overrides });
    setReveal({ path });
    setView('tree');
  };

  const errLine = error?.line;
  const errColumn = error?.column ?? 1;
  const highlight = input.length <= HIGHLIGHT_LIMIT;
  const inputExtensions = useMemo(
    () => [
      ...(highlight ? [jsonLang, syntaxColors] : []),
      ...(errLine ? [errorMarker(errLine, errColumn)] : []),
    ],
    [highlight, errLine, errColumn],
  );
  const outputExtensions = useMemo(
    () => [showTabs, ...(highlight ? [jsonLang, syntaxColors] : [])],
    [highlight],
  );

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) void file.text().then(setInput);
  };

  const status = !input.trim()
    ? null
    : busy
      ? { tone: 'text-muted', text: 'Formatting…' }
      : error
        ? { tone: 'text-danger', text: 'Invalid JSON' }
        : { tone: 'text-success', text: 'Valid JSON' };

  return (
    <>
      <ToolActions>
        <Toggle label="Sort keys" checked={sortKeys} onChange={setSortKeys} />
      </ToolActions>
      <Workspace>
        <SplitPane
          single={inputHidden}
          left={
            <Pane
              hidden={inputHidden}
              // Drop a .json file anywhere on the input pane.
              className={cx(dragging && 'bg-accent-subtle')}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
            >
              <PaneHeader
                title="Input"
                actions={
                  input && (
                    <>
                      <Button variant="ghost" size="sm" onClick={() => setInput('')}>
                        Clear
                      </Button>
                      <IconButton
                        icon={PanelLeftClose}
                        label="Hide input"
                        onClick={() => setInputHidden(true)}
                      />
                    </>
                  )
                }
              />
              <Editor
                label="Input"
                value={input}
                onChange={setInput}
                lineNumbers
                placeholder="Paste JSON or drop a .json file"
                extensions={inputExtensions}
              />
              {error && (
                <ErrorBanner message={error.error} line={error.line} column={error.column} />
              )}
              {!error && shown && shown.warnings.length > 0 && (
                <div className="flex flex-col gap-1 px-5 py-3 text-[13px] text-warning">
                  {shown.warnings.slice(0, 3).map((w) => (
                    <p key={w} className="m-0 flex items-start gap-2">
                      <TriangleAlert
                        size={16}
                        strokeWidth={1.5}
                        className="mt-0.5 shrink-0"
                        aria-hidden
                      />
                      <span className="selectable">{w}</span>
                    </p>
                  ))}
                  {shown.warnings.length > 3 && (
                    <p className="m-0 pl-6 text-muted">
                      And {shown.warnings.length - 3} more duplicate keys.
                    </p>
                  )}
                </div>
              )}
            </Pane>
          }
          right={
            <Pane>
              <PaneHeader
                title={
                  inputHidden ? (
                    <span className="-ml-2 flex items-center gap-1">
                      <IconButton
                        icon={PanelLeftOpen}
                        label="Show input"
                        onClick={() => setInputHidden(false)}
                      />
                      Output
                    </span>
                  ) : (
                    'Output'
                  )
                }
                sub={error && shown ? 'Last valid JSON' : undefined}
                actions={
                  <>
                    {view === 'formatted' && (
                      <span className="mr-1 flex items-center gap-2">
                        <span className="text-[12px] text-muted" aria-hidden>
                          Indent
                        </span>
                        <Segmented
                          size="sm"
                          label="Indent"
                          value={indent}
                          options={INDENT_OPTIONS}
                          onChange={setIndent}
                        />
                      </span>
                    )}
                    {view === 'tree' && shown && (
                      <>
                        <IconButton
                          icon={ChevronsUpDown}
                          label="Expand all"
                          onClick={() => setExpansion({ depth: Infinity, overrides: new Map() })}
                        />
                        <IconButton
                          icon={ChevronsDownUp}
                          label="Collapse all"
                          onClick={() => setExpansion({ depth: 1, overrides: new Map() })}
                        />
                      </>
                    )}
                    <Segmented
                      size="sm"
                      label="Output view"
                      value={view}
                      options={VIEW_OPTIONS}
                      onChange={(v) => {
                        setReveal(undefined);
                        setView(v);
                      }}
                    />
                    {view !== 'table' && (
                      <CopyButton text={() => shown?.output ?? ''} label="Copy formatted JSON" />
                    )}
                  </>
                }
              />
              {!shown ? (
                <EmptyState>
                  Paste JSON on the left or drop a .json file.
                  <div className="mt-3">
                    <Button size="sm" onClick={() => setInput(SAMPLE)}>
                      Load sample
                    </Button>
                  </div>
                </EmptyState>
              ) : (
                <div
                  className={cx(
                    'flex min-h-0 flex-1 flex-col transition-opacity duration-150',
                    (error || busy) && 'opacity-50',
                  )}
                >
                  {view === 'formatted' ? (
                    <Editor
                      label="Output"
                      value={shown.output}
                      readOnly
                      lineNumbers
                      extensions={outputExtensions}
                    />
                  ) : view === 'table' ? (
                    table && sourcePath ? (
                      <Table
                        key={sourcePath}
                        table={table}
                        path={sourcePath}
                        arrays={arrays}
                        onPath={setTablePath}
                        onOpen={openInTree}
                      />
                    ) : (
                      <NoTable />
                    )
                  ) : (
                    <Tree
                      root={shown.root}
                      sortKeys={sortKeys}
                      expansion={expansion}
                      onExpansion={setExpansion}
                      reveal={reveal}
                      onSelect={(path, node) => {
                        if (node.kind === 'array') setTablePath(path);
                      }}
                    />
                  )}
                </div>
              )}
            </Pane>
          }
        />
      </Workspace>
      <StatusBar>
        {status && <span className={status.tone}>{status.text}</span>}
        {shown && !error && <span>{shown.summary.shape}</span>}
        {shown && !error && <span>{formatBytes(shown.summary.bytes)}</span>}
        {!error && shown && shown.warnings.length > 0 && (
          <span className="text-warning">
            {shown.warnings.length} duplicate {shown.warnings.length === 1 ? 'key' : 'keys'}
          </span>
        )}
      </StatusBar>
    </>
  );
}
