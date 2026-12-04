import { describe, expect, it } from 'vitest';
import type { ToolManifest } from '@/tools/types';
import { buildSidebar, togglePin } from './sidebarModel';

const t = (id: string, category: ToolManifest['category']) =>
  ({ id, name: id, category }) as unknown as ToolManifest;
const tools = [t('regex', 'text'), t('json', 'data'), t('timestamp', 'time'), t('jwt', 'security')];

describe('buildSidebar', () => {
  it('groups by category in display order and skips empty groups', () => {
    const m = buildSidebar(tools, []);
    expect(m.groups.map((g) => g.label)).toEqual(['Time', 'Data', 'Security', 'Text']);
    expect(m.pinned).toEqual([]);
  });
  it('keeps pin order and drops unknown ids', () => {
    const m = buildSidebar(tools, ['jwt', 'gone', 'json']);
    expect(m.pinned.map((p) => p.id)).toEqual(['jwt', 'json']);
  });
  it('handles no tools', () => {
    expect(buildSidebar([], ['json'])).toEqual({ pinned: [], groups: [] });
  });
});

describe('togglePin', () => {
  it('adds and removes', () => {
    expect(togglePin(['a'], 'b')).toEqual(['a', 'b']);
    expect(togglePin(['a', 'b'], 'a')).toEqual(['b']);
  });
  it('caps at nine pins', () => {
    const nine = Array.from({ length: 9 }, (_, i) => `t${i}`);
    expect(togglePin(nine, 'x')).toEqual(nine);
  });
});
