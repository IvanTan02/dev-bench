import { RangeSetBuilder } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';

const lineMark = Decoration.line({ class: 'cm-error-line' });
const charMark = Decoration.mark({ class: 'cm-error-char' });

const theme = EditorView.baseTheme({
  '.cm-error-line': { backgroundColor: 'var(--danger-subtle)' },
  '.cm-error-char': {
    textDecoration: 'underline wavy var(--danger)',
    textDecorationSkipInk: 'none',
    textUnderlineOffset: '3px',
  },
});

/**
 * Marks an error position (1-based line and column) in an editor: the line gets a tint and the
 * character a wavy underline. Positions are clamped to the current document, so it's safe while
 * the user keeps typing before the next parse.
 */
export function errorMarker(line: number, column: number) {
  return [
    theme,
    EditorView.decorations.of((view): DecorationSet => {
      const doc = view.state.doc;
      const b = new RangeSetBuilder<Decoration>();
      if (line < 1 || line > doc.lines) return b.finish();
      const l = doc.line(line);
      const from = Math.min(l.from + Math.max(column - 1, 0), l.to);
      b.add(l.from, l.from, lineMark);
      // At the end of a line there's no character to underline; mark the last one instead.
      const start = from < l.to ? from : Math.max(l.to - 1, l.from);
      if (start < l.to) b.add(start, start + 1, charMark);
      return b.finish();
    }),
  ];
}
