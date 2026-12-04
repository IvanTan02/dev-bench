import { CATEGORIES, CATEGORY_LABEL, type Category, type ToolManifest } from '@/tools/types';

export interface SidebarModel {
  pinned: ToolManifest[];
  groups: { category: Category; label: string; tools: ToolManifest[] }[];
}

/** Pinned tools (in pin order, unknown ids dropped) + non-empty category groups in display order. */
export function buildSidebar(
  tools: readonly ToolManifest[],
  pinnedIds: readonly string[],
): SidebarModel {
  const byId = new Map(tools.map((t) => [t.id, t]));
  const pinned = pinnedIds.map((id) => byId.get(id)).filter((t): t is ToolManifest => !!t);
  const groups = CATEGORIES.map((category) => ({
    category,
    label: CATEGORY_LABEL[category],
    tools: tools.filter((t) => t.category === category),
  })).filter((g) => g.tools.length > 0);
  return { pinned, groups };
}

/** Pin or unpin a tool; at most 9 pins (⌘1–9). */
export function togglePin(pins: readonly string[], id: string): string[] {
  if (pins.includes(id)) return pins.filter((p) => p !== id);
  return pins.length >= 9 ? [...pins] : [...pins, id];
}
