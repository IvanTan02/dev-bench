import type { ToolManifest } from './types';

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Turns the glob result into the tool list: drops `_template` and other `_` folders,
 * checks that each id matches its folder, rejects duplicates, sorts by name.
 * Problems are returned (and logged by the registry) instead of crashing the app.
 */
export function buildRegistry(modules: Record<string, { default?: ToolManifest }>): {
  tools: ToolManifest[];
  problems: string[];
} {
  const tools: ToolManifest[] = [];
  const problems: string[] = [];
  const seen = new Set<string>();

  for (const [path, mod] of Object.entries(modules)) {
    const folder = path.split('/').at(-2) ?? '';
    if (folder.startsWith('_')) continue;
    const m = mod.default;
    if (!m) {
      problems.push(`${path}: no default export. Export the ToolManifest as default.`);
      continue;
    }
    if (m.id !== folder) {
      problems.push(`${path}: id "${m.id}" must equal its folder name "${folder}".`);
      continue;
    }
    if (!ID.test(m.id)) {
      problems.push(`${path}: id "${m.id}" must be kebab-case.`);
      continue;
    }
    if (seen.has(m.id)) {
      problems.push(`${path}: duplicate id "${m.id}".`);
      continue;
    }
    seen.add(m.id);
    tools.push(m);
  }

  tools.sort((a, b) => a.name.localeCompare(b.name));
  return { tools, problems };
}
