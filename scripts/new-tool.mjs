#!/usr/bin/env node
// Usage: npm run new-tool <id>   e.g. npm run new-tool text-diff
// Copies src/tools/_template to src/tools/<id> and docs/tools/_TEMPLATE.md to docs/tools/<id>.md.
import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const id = process.argv[2];

const fail = (msg) => {
  console.error(`new-tool: ${msg}`);
  process.exit(1);
};

if (!id) fail('Pass a tool id, e.g. npm run new-tool text-diff');
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id))
  fail(`"${id}" isn't kebab-case. Use lowercase words joined by "-".`);

const src = join(root, 'src/tools/_template');
const dest = join(root, 'src/tools', id);
if (existsSync(dest)) fail(`src/tools/${id} already exists.`);

const name = id
  .split('-')
  .join(' ')
  .replace(/^./, (c) => c.toUpperCase());

cpSync(src, dest, { recursive: true });
for (const file of readdirSync(dest)) {
  const p = join(dest, file);
  const text = readFileSync(p, 'utf8')
    .replaceAll("'_template'", `'${id}'`)
    .replaceAll("'Template tool'", `'${name}'`);
  writeFileSync(p, text.replace(/^\/\/ Copied by `npm run new-tool <id>`.*\n/m, ''));
}

const spec = join(root, 'docs/tools', `${id}.md`);
if (!existsSync(spec)) cpSync(join(root, 'docs/tools/_TEMPLATE.md'), spec);

console.log(`Created src/tools/${id} and docs/tools/${id}.md.
Next: fill in the spec, then index.ts (name, description, category, icon),
write logic.ts + logic.test.ts, then Tool.tsx. The tool appears in the sidebar automatically.`);
