import { buildRegistry } from './buildRegistry';
import type { ToolManifest } from './types';

// Adding a folder with an index.ts registers the tool. No central list to edit.
const modules = import.meta.glob<{ default?: ToolManifest }>(['./*/index.ts', '!./_*/index.ts'], {
  eager: true,
});

const { tools: discovered, problems } = buildRegistry(modules);
if (problems.length) console.warn('[DevBench] tool registry:\n' + problems.join('\n'));

export const tools: readonly ToolManifest[] = discovered;
export const toolById: ReadonlyMap<string, ToolManifest> = new Map(tools.map((t) => [t.id, t]));
