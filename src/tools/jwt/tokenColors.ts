import { RangeSetBuilder } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';
import type { PartName } from './logic';

const marks: Record<PartName, Decoration> = {
  header: Decoration.mark({ class: 'cm-jwt-header' }),
  payload: Decoration.mark({ class: 'cm-jwt-payload' }),
  signature: Decoration.mark({ class: 'cm-jwt-signature' }),
};

const theme = EditorView.baseTheme({
  '.cm-jwt-header': { color: 'var(--jwt-header)' },
  '.cm-jwt-payload': { color: 'var(--jwt-payload)' },
  '.cm-jwt-signature': { color: 'var(--jwt-signature)' },
  '.cm-content': { wordBreak: 'break-all' },
});

/**
 * Colours the header, payload and signature of the token in the input editor. Ranges come from the
 * last decode and are clamped to the current document, so typing ahead of a decode is safe.
 */
export function tokenColors(ranges: Record<PartName, [number, number]>) {
  return [
    theme,
    EditorView.lineWrapping,
    EditorView.decorations.of((view): DecorationSet => {
      const b = new RangeSetBuilder<Decoration>();
      const len = view.state.doc.length;
      for (const part of ['header', 'payload', 'signature'] as const) {
        const from = Math.min(ranges[part][0], len);
        const to = Math.min(ranges[part][1], len);
        if (to > from) b.add(from, to, marks[part]);
      }
      return b.finish();
    }),
  ];
}
