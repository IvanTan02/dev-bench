/** Hash routes: #/tool/<id>. Pure parsing lives here so it can be tested. */
export type Route = { name: 'tool'; id: string } | { name: 'home' };

export function parseHash(hash: string): Route {
  const m = /^#\/tool\/([a-z0-9-]+)\/?$/.exec(hash);
  return m?.[1] ? { name: 'tool', id: m[1] } : { name: 'home' };
}

export const toolHash = (id: string) => `#/tool/${id}`;
