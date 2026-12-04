import { StateEffect, StateField, type Extension } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';
import { findAll } from './find/matches';
import type { FindTarget } from './find/types';

/*
 * Find support for CodeMirror. CodeMirror only renders visible lines, so DOM highlighting
 * can't reach the whole document; matches are computed on the text and drawn as decorations.
 */
interface FindState {
  query: string;
  matches: number[];
  current: number;
}

const setFind = StateEffect.define<FindState>();
const allMark = Decoration.mark({ class: 'cm-db-find' });
const currentMark = Decoration.mark({ class: 'cm-db-find cm-db-find-current' });

const findField = StateField.define<{ state: FindState; deco: DecorationSet }>({
  create: () => ({ state: { query: '', matches: [], current: -1 }, deco: Decoration.none }),
  update(value, tr) {
    let next = value;
    if (tr.docChanged && value.state.query) next = { ...value, deco: value.deco.map(tr.changes) };
    for (const e of tr.effects) {
      if (!e.is(setFind)) continue;
      const { query, matches, current } = e.value;
      const len = query.length;
      const deco = Decoration.set(
        matches.map((from, i) => (i === current ? currentMark : allMark).range(from, from + len)),
      );
      next = { state: e.value, deco };
    }
    return next;
  },
  provide: (f) => EditorView.decorations.from(f, (v) => v.deco),
});

export const findTheme = EditorView.baseTheme({
  '.cm-db-find': { backgroundColor: 'var(--find)', borderRadius: '2px' },
  '.cm-db-find-current': {
    backgroundColor: 'var(--find-current)',
    outline: '1.5px solid var(--find-current-ring)',
  },
});

export const editorFindExtension: Extension = [findField, findTheme];

/** A FindTarget backed by a CodeMirror view. `getView` is read lazily so the view can be created later. */
export function createEditorFindTarget(
  getView: () => EditorView | null,
  onDocChange: (listener: () => void) => () => void,
): FindTarget {
  let query = '';
  let matches: number[] = [];
  return {
    search(q) {
      const view = getView();
      query = q;
      matches = view && q ? findAll(view.state.doc.toString(), q) : [];
      view?.dispatch({ effects: setFind.of({ query, matches, current: -1 }) });
      return matches.length;
    },
    select(index) {
      const view = getView();
      const from = matches[index];
      if (!view) return;
      if (from == null) {
        view.dispatch({ effects: setFind.of({ query, matches, current: -1 }) });
        return;
      }
      view.dispatch({
        effects: [
          setFind.of({ query, matches, current: index }),
          EditorView.scrollIntoView(from, { y: 'nearest', yMargin: 48 }),
        ],
      });
    },
    clear() {
      query = '';
      matches = [];
      getView()?.dispatch({ effects: setFind.of({ query: '', matches: [], current: -1 }) });
    },
    subscribe: onDocChange,
  };
}
