import { usePersistentState } from '@/lib/usePersistentState';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import {
  Button,
  CopyButton,
  Editor,
  ErrorBanner,
  Pane,
  PaneHeader,
  SplitPane,
  StatusBar,
  ToolActions,
  Workspace,
} from '@/ui';
import { textStats } from './logic';

const TOOL_ID = '_template';
const SAMPLE = 'DevBench keeps your data on this Mac.\nPaste anything here.';

// UI only: all real work happens in logic.ts.
export function Tool() {
  const [input, setInput] = usePersistentState(TOOL_ID, 'input', SAMPLE);
  const result = textStats(useDebouncedValue(input));
  const summary = result.ok
    ? `${result.value.lines} lines\n${result.value.words} words\n${result.value.characters} characters`
    : '';

  return (
    <>
      <ToolActions>
        <Button variant="primary" onClick={() => setInput(SAMPLE)}>
          Load sample
        </Button>
      </ToolActions>
      <Workspace>
        <SplitPane
          left={
            <Pane>
              <PaneHeader title="Input" />
              <Editor label="Input" value={input} onChange={setInput} placeholder="Paste text" />
            </Pane>
          }
          right={
            <Pane>
              <PaneHeader
                title="Output"
                actions={<CopyButton text={summary} label="Copy output" />}
              />
              {result.ok ? (
                <Editor label="Output" value={summary} readOnly />
              ) : (
                <ErrorBanner message={result.error} />
              )}
            </Pane>
          }
        />
      </Workspace>
      <StatusBar>
        <span className={result.ok ? 'text-success' : 'text-danger'}>
          {result.ok ? 'Ready' : 'Input too large'}
        </span>
      </StatusBar>
    </>
  );
}
