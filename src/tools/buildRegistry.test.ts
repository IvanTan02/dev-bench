import { describe, expect, it } from 'vitest';
import { buildRegistry } from './buildRegistry';
import type { ToolManifest } from './types';

const tool = (id: string, name = id): ToolManifest =>
  ({ id, name, description: '', category: 'data', keywords: [] }) as unknown as ToolManifest;

describe('buildRegistry', () => {
  it('collects tools sorted by name and skips _ folders', () => {
    const { tools, problems } = buildRegistry({
      './uuid/index.ts': { default: tool('uuid', 'UUID') },
      './json/index.ts': { default: tool('json', 'JSON') },
      './_template/index.ts': { default: tool('_template') },
    });
    expect(tools.map((t) => t.id)).toEqual(['json', 'uuid']);
    expect(problems).toEqual([]);
  });

  it('returns an empty list when there are no tools', () => {
    expect(buildRegistry({})).toEqual({ tools: [], problems: [] });
  });

  it('reports id/folder mismatches, bad ids, duplicates and missing exports', () => {
    const { tools, problems } = buildRegistry({
      './json/index.ts': { default: tool('jsn') },
      './Bad_Id/index.ts': { default: tool('Bad_Id') },
      './a/index.ts': { default: tool('a') },
      './b/index.ts': {},
    });
    expect(tools.map((t) => t.id)).toEqual(['a']);
    expect(problems).toHaveLength(3);
    expect(problems[0]).toContain('must equal its folder name');
    expect(problems[1]).toContain('kebab-case');
    expect(problems[2]).toContain('no default export');
  });
});
