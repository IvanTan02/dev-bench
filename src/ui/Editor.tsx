import { useEffect, useRef, useState } from 'react';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, indentOnInput } from '@codemirror/language';
import { Compartment, EditorState, type Extension } from '@codemirror/state';
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  keymap,
  lineNumbers,
  placeholder as placeholderExt,
} from '@codemirror/view';
import { createEditorFindTarget, editorFindExtension } from './editorFind';
import { useFindTargets } from './find';

export interface EditorProps {
  value: string;
  onChange?: (value: string) => void;
  /** Accessible name; also used as the find bar's label for this pane. */
  label: string;
  readOnly?: boolean;
  placeholder?: string;
  lineNumbers?: boolean;
  /** Language support or other CodeMirror extensions from the tool. */
  extensions?: Extension[];
  /** Register this editor with app-wide ⌘F (default true). */
  findable?: boolean;
  className?: string;
}

const NO_EXTENSIONS: Extension[] = [];

const theme = EditorView.theme({
  '&': { height: '100%', fontSize: '12.5px', backgroundColor: 'transparent', color: 'var(--text)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '20px', overflow: 'auto' },
  '.cm-content': { padding: '4px 0 20px', caretColor: 'var(--accent)' },
  '.cm-line': { padding: '0 20px' },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    border: 'none',
    color: 'var(--text-subtle)',
    paddingLeft: '8px',
  },
  '.cm-activeLine': { backgroundColor: 'color-mix(in srgb, var(--surface-2) 60%, transparent)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--text-muted)' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--accent-subtle) !important',
  },
  '.cm-cursor': { borderLeftColor: 'var(--accent)' },
  '.cm-placeholder': { color: 'var(--text-subtle)' },
  '.cm-matchingBracket': { backgroundColor: 'var(--accent-subtle)', outline: 'none' },
});

/** CodeMirror 6 editor used for every code/text pane (CLAUDE.md stack rule). */
export function Editor({
  value,
  onChange,
  label,
  readOnly = false,
  placeholder,
  lineNumbers: showLines = false,
  extensions = NO_EXTENSIONS,
  findable = true,
  className,
}: EditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const docListeners = useRef(new Set<() => void>());
  const dynamic = useRef(new Compartment());

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Create the view once.
  useEffect(() => {
    if (!host.current) return;
    const v = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          theme,
          editorFindExtension,
          EditorView.contentAttributes.of({ 'aria-label': label }),
          EditorView.updateListener.of((u) => {
            if (!u.docChanged) return;
            docListeners.current.forEach((l) => l());
            onChangeRef.current?.(u.state.doc.toString());
          }),
          dynamic.current.of([]),
        ],
      }),
    });
    view.current = v;
    return () => {
      v.destroy();
      view.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- created once; props sync below
  }, []);

  // Sync options that can change.
  useEffect(() => {
    view.current?.dispatch({
      effects: dynamic.current.reconfigure([
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
        showLines ? lineNumbers() : [],
        readOnly ? [] : highlightActiveLine(),
        placeholder ? placeholderExt(placeholder) : [],
        ...extensions,
      ]),
    });
  }, [readOnly, showLines, placeholder, extensions]);

  // Sync value set from outside (Format, Sample, …) without clobbering the cursor on every keystroke.
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const current = v.state.doc.toString();
    if (current !== value) v.dispatch({ changes: { from: 0, to: current.length, insert: value } });
  }, [value]);

  // These callbacks run only when find searches or subscribes (outside render).
  // eslint-disable-next-line react-hooks/refs
  const [target] = useState(() =>
    createEditorFindTarget(
      () => view.current,
      (l) => {
        docListeners.current.add(l);
        return () => void docListeners.current.delete(l);
      },
    ),
  );
  useFindTargets([findable ? target : null]);

  return <div ref={host} className={`min-h-0 flex-1 overflow-hidden ${className ?? ''}`} />;
}
