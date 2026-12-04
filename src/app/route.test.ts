import { describe, expect, it } from 'vitest';
import { parseHash, toolHash } from './route';

describe('parseHash', () => {
  it('parses tool routes', () => {
    expect(parseHash('#/tool/json')).toEqual({ name: 'tool', id: 'json' });
    expect(parseHash('#/tool/uuid-ulid/')).toEqual({ name: 'tool', id: 'uuid-ulid' });
    expect(parseHash(toolHash('regex'))).toEqual({ name: 'tool', id: 'regex' });
  });
  it('falls back to home for anything else', () => {
    for (const h of ['', '#', '#/tool/', '#/tool/Bad_Id', '#/other/json', '#/tool/a/b'])
      expect(parseHash(h)).toEqual({ name: 'home' });
  });
});
