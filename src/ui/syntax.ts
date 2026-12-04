import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';

/** Code colours for every editor, from the design tokens (light and dark follow the theme). */
export const syntaxColors = syntaxHighlighting(
  HighlightStyle.define([
    { tag: t.propertyName, color: 'var(--syntax-key)' },
    { tag: t.string, color: 'var(--syntax-string)' },
    { tag: t.number, color: 'var(--syntax-number)' },
    { tag: [t.bool, t.null], color: 'var(--syntax-boolean)' },
    { tag: [t.punctuation, t.separator, t.brace, t.squareBracket], color: 'var(--text-muted)' },
    { tag: t.comment, color: 'var(--text-subtle)', fontStyle: 'italic' },
  ]),
);
